#!/usr/bin/env python3
"""
TRIADE Webmail - popula as caixas fictícias do laboratório (GreenMail).

Somente biblioteca padrão do Python. Executado dentro da rede interna do
Docker Compose (serviço "seeder"); não acessa nenhum servidor externo.

Todos os nomes, empresas, domínios (.example / .test) e conteúdos são fictícios.

Uso:
  python seed.py              # popula somente se as caixas estiverem vazias
  python seed.py --reset      # apaga tudo (mensagens e pastas extras) e popula de novo
  python seed.py --check      # apenas mostra a contagem por pasta
  python seed.py --limites    # (re)cria a conta de PIOR CASO (dados no limite do realista)
  python seed.py --limites --se-vazia   # só cria se a conta estiver vazia (usado pelos testes)
"""
import argparse
import imaplib
import os
import random
import smtplib
import struct
import sys
import time
import zlib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import format_datetime, make_msgid

IMAP_HOST = os.environ.get("LAB_IMAP_HOST", "mail")
IMAP_PORT = int(os.environ.get("LAB_IMAP_PORT", "3143"))
SMTP_HOST = os.environ.get("LAB_SMTP_HOST", "mail")
SMTP_PORT = int(os.environ.get("LAB_SMTP_PORT", "3025"))
TZ = timezone(timedelta(hours=-3))
NOW = datetime.now(TZ).replace(second=0, microsecond=0)
RND = random.Random(2026)

ACCOUNTS = {
    "admin": ("Administração TRIADE", "admin@triade.test", os.environ.get("LAB_PASS_ADMIN", "")),
    "comercial": ("Comercial TRIADE", "comercial@triade.test", os.environ.get("LAB_PASS_COMERCIAL", "")),
    "suporte": ("Suporte TRIADE", "suporte@triade.test", os.environ.get("LAB_PASS_SUPORTE", "")),
}
# Conta de pior caso (ferramenta de desenvolvimento, fora das contas de demonstração):
# nomes longos, sem nome, CJK, RTL, emoji, assuntos sem espaço, pastas profundas,
# contadores grandes, vazia, uma mensagem. Não entra em report() nem nos testes.
LIMITES = ("Aleksandra Wiśniewska-Kowalczyk", "aleksandra.wisniewska-kowalczyk@triade.test",
           os.environ.get("LAB_PASS_LIMITES", ""))
SPECIAL = ["Sent", "Drafts", "Junk", "Trash"]
EXTRA = {"admin": ["Projetos", "Projetos.Infraestrutura"], "comercial": ["Clientes", "Clientes.Alfa"], "suporte": ["Chamados encerrados"]}

PEOPLE = [
    ("Mariana Costa", "mariana.costa@cliente-alfa.example"),
    ("Ricardo Almeida", "ricardo.almeida@fornecedor-beta.example"),
    ("Juliana Ferreira", "juliana.ferreira@grupo-gama.example"),
    ("Paulo Henrique Souza", "paulo.souza@delta-logistica.example"),
    ("Fernanda Lima", "fernanda.lima@epsilon-consultoria.example"),
    ("Carlos Eduardo Rocha", "carlos.rocha@zeta-industria.example"),
    ("Beatriz Nogueira", "beatriz.nogueira@cliente-alfa.example"),
    ("Financeiro Eta Serviços", "financeiro@eta-servicos.example"),
    ("Thiago Martins", "thiago.martins@teta-tecnologia.example"),
    ("Aline Barbosa", "aline.barbosa@iota-educacao.example"),
    ("Rafael Gonçalves", "rafael.goncalves@kappa-saude.example"),
    ("Camila Ribeiro", "camila.ribeiro@lambda-engenharia.example"),
]
SPAMMERS = [
    ("Promoções Imperdíveis", "ofertas@promo-relampago.example"),
    ("Central de Prêmios", "premios@sorteio-garantido.example"),
    ("Crédito Fácil", "contato@credito-facil-ja.example"),
    ("Segurança da Conta", "alerta@verificacao-conta.example"),
]

INBOX_TOPICS = {
    "admin": [
        ("Relatório mensal de uso do webmail", "Segue o relatório consolidado de uso do mês, com volume de mensagens e armazenamento por departamento.", "relatorio-uso.csv"),
        ("Renovação do certificado do ambiente de testes", "O certificado do ambiente de homologação vence em 30 dias. Precisamos agendar a renovação.", None),
        ("Ata da reunião de planejamento", "Compartilho a ata da reunião de planejamento trimestral. Peço que revisem os itens de ação.", "ata-planejamento.pdf"),
        ("Atualização da política de senhas", "A nova política exige senhas com no mínimo 12 caracteres e troca a cada 180 dias.", None),
        ("Convite: treinamento interno de segurança", "Convidamos toda a equipe para o treinamento de conscientização em segurança da informação.", None),
        ("Backup semanal concluído", "O backup semanal foi concluído sem erros. Tempo total: 42 minutos.", "log-backup.txt"),
        ("Solicitação de nova conta de e-mail", "Favor criar uma conta para o novo colaborador do setor financeiro, com início na próxima segunda-feira.", None),
        ("Inventário de equipamentos atualizado", "Atualizei a planilha de inventário com os notebooks entregues este mês.", "inventario.csv"),
        ("Pauta do comitê de TI", "Itens da pauta: migração de servidores, orçamento 2027 e revisão de contratos.", None),
        ("Pesquisa de satisfação interna", "Pedimos alguns minutos para responder à pesquisa de satisfação com os serviços de TI.", None),
        ("Manutenção programada no sábado", "Haverá manutenção programada no sábado, das 22h às 2h. O webmail poderá ficar indisponível.", None),
        ("Fatura de serviços de nuvem", "Segue a fatura referente aos serviços de nuvem do mês corrente.", "fatura-servicos.pdf"),
        ("Logotipo para assinatura de e-mail", "Envio a imagem provisória para testes de assinatura de e-mail.", "imagem-teste.png"),
        ("Revisão de acessos trimestral", "Precisamos revisar os acessos administrativos até o fim do mês.", None),
    ],
    "comercial": [
        ("Pedido de orçamento - 50 licenças", "Gostaríamos de receber um orçamento para 50 licenças com suporte anual.", None),
        ("Contrato para revisão", "Segue a minuta do contrato para revisão do jurídico. Aguardo retorno até sexta-feira.", "minuta-contrato.pdf"),
        ("Tabela de preços 2027", "Encaminho a tabela de preços vigente a partir de janeiro de 2027.", "tabela-precos-2027.csv"),
        ("Reunião de alinhamento na quinta", "Podemos fazer uma reunião de alinhamento na quinta às 10h?", None),
        ("Nota fiscal de serviço", "Segue a nota fiscal referente aos serviços prestados em outubro.", "nota-fiscal.pdf"),
        ("Feedback sobre a demonstração", "A equipe gostou bastante da demonstração. Temos algumas dúvidas sobre integração.", None),
        ("Indicação de novo cliente", "Indiquei a vocês uma empresa parceira que procura solução de e-mail corporativo.", None),
        ("Atualização cadastral", "Favor atualizar nosso endereço de cobrança conforme o documento anexo.", "dados-cadastrais.txt"),
        ("Convite para feira de tecnologia", "Convidamos sua empresa para expor na feira regional de tecnologia.", None),
        ("Renovação de contrato anual", "Nosso contrato vence no próximo mês. Gostaríamos de discutir a renovação.", None),
        ("Dúvida sobre migração de contas", "Quanto tempo leva a migração de 200 contas de outro provedor?", None),
        ("Apresentação institucional", "Segue a apresentação institucional para a reunião com a diretoria.", "apresentacao.pdf"),
        ("Previsão de faturamento", "Encaminho a previsão de faturamento do próximo trimestre.", "previsao.csv"),
    ],
    "suporte": [
        ("Chamado #1043 - Erro ao anexar arquivo", "Ao anexar um arquivo de 8 MB aparece uma mensagem de erro. Print em anexo.", "erro-anexo.png"),
        ("Chamado #1045 - Assinatura não aparece", "Configurei a assinatura, mas ela não aparece nas respostas.", None),
        ("Dúvida sobre configuração no celular", "Quais são as configurações de IMAP e SMTP para o aplicativo do celular?", None),
        ("Agradecimento pelo atendimento", "Muito obrigada pela agilidade no atendimento de ontem!", None),
        ("Chamado #1047 - Caixa de entrada cheia", "Recebi um aviso de cota excedida. Como libero espaço?", None),
        ("Chamado #1048 - Filtro de spam", "Mensagens legítimas de um fornecedor estão indo para o spam.", "cabecalhos.txt"),
        ("Chamado #1050 - Senha expirada", "Minha senha expirou e não consigo trocá-la pelo webmail.", None),
        ("Relatório de chamados da semana", "Segue o consolidado de chamados abertos e encerrados na semana.", "chamados-semana.csv"),
        ("Chamado #1051 - Pastas sumiram", "As pastas que criei não aparecem mais na lista lateral.", None),
        ("Manual do usuário atualizado", "Disponibilizamos a nova versão do manual do usuário.", "manual-usuario.pdf"),
        ("Chamado #1052 - Resposta automática", "Como configuro uma resposta automática de férias?", None),
        ("Chamado #1053 - Busca não encontra mensagens", "A busca por remetente não retorna mensagens antigas.", None),
        ("Pesquisa de satisfação do atendimento", "Avalie o atendimento recebido no chamado #1040.", None),
    ],
}

THREADS = {
    "admin": ("Projeto de migração do servidor de e-mail", PEOPLE[8], [
        "Olá! Enviamos o cronograma preliminar da migração. A janela sugerida é no último fim de semana do mês.",
        "Obrigado, Thiago. O cronograma está aprovado. Precisamos apenas confirmar o plano de retorno em caso de falha.",
        "Perfeito. Incluí o plano de retorno no documento anexo. Fico no aguardo da confirmação final.",
    ], "cronograma-migracao.pdf"),
    "comercial": ("Proposta comercial - Cliente Alfa", PEOPLE[0], [
        "Bom dia! Poderiam nos enviar uma proposta para 120 caixas de e-mail com armazenamento de 10 GB?",
        "Bom dia, Mariana! Segue a proposta em anexo, com condições especiais para contrato de 24 meses.",
        "Recebemos a proposta, obrigada. A diretoria pediu uma condição de pagamento trimestral. É possível?",
        "Sim, é possível. Ajustamos a proposta para pagamento trimestral sem alteração no valor total.",
    ], "proposta-cliente-alfa.pdf"),
    "suporte": ("Chamado #1042 - Não consigo acessar a caixa de entrada", PEOPLE[9], [
        "Desde hoje cedo não consigo acessar minha caixa de entrada. Aparece 'falha de autenticação'.",
        "Olá, Aline. Verificamos que a conta estava bloqueada por tentativas incorretas. Já desbloqueamos. Pode testar?",
        "Funcionou! Consegui acessar normalmente. Obrigada pelo retorno rápido.",
    ], None),
}

INTERNAL = [
    ("admin", "comercial", "Metas comerciais do trimestre", "Compartilho as metas do trimestre aprovadas pela diretoria. Vamos conversar na reunião de segunda."),
    ("admin", "suporte", "Escala de plantão de dezembro", "Segue a escala de plantão do suporte para dezembro. Avisem se houver conflito."),
    ("comercial", "suporte", "Cliente Alfa: acompanhamento da implantação", "O Cliente Alfa assinou o contrato. Podem acompanhar a implantação a partir da próxima semana?"),
    ("suporte", "admin", "Indicadores de atendimento de novembro", "Fechamos novembro com 96% dos chamados resolvidos dentro do prazo."),
    ("comercial", "admin", "Aprovação de desconto especial", "Preciso de aprovação para um desconto de 8% na proposta do Grupo Gama."),
]

SPAM = [
    ("Você ganhou um prêmio! Resgate agora!!!", "Parabéns! Você foi sorteado. Clique para resgatar seu prêmio (mensagem fictícia de spam)."),
    ("Empréstimo aprovado sem consulta", "Crédito liberado em minutos, sem burocracia. (mensagem fictícia de spam)"),
    ("Confirme seus dados para evitar o bloqueio", "Sua conta será bloqueada em 24 horas. (exemplo fictício de phishing para testes)"),
]
TRASH = [
    ("Reunião cancelada", "A reunião de sexta foi cancelada."),
    ("Newsletter semanal (edição antiga)", "Resumo das novidades da semana passada."),
    ("Promoção encerrada", "A promoção do mês anterior foi encerrada."),
]
DRAFTS = [
    ("Rascunho: resposta pendente", "Olá,\n\nAinda preciso confirmar alguns pontos antes de responder.\n\n[rascunho]"),
    ("Rascunho: comunicado interno", "Prezados,\n\nInformamos que...\n\n[rascunho]"),
]


# ---------------------------------------------------------------- anexos fictícios
def fake_pdf(title):
    text = f"Documento ficticio de laboratorio - {title}".encode("latin-1", "replace")
    stream = b"BT /F1 14 Tf 50 780 Td (" + text + b") Tj ET"
    objs = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out, offsets = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n".encode() + o + b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    out += b"".join(f"{o:010d} 00000 n \n".encode() for o in offsets)
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return out


def fake_png(w=64, h=32, rgb=(51, 70, 168)):
    raw = b"".join(b"\x00" + bytes(rgb) * w for _ in range(h))
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + \
        chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


def fake_attachment(name):
    ext = name.rsplit(".", 1)[-1]
    if ext == "pdf":
        return fake_pdf(name), "application", "pdf"
    if ext == "png":
        return fake_png(), "image", "png"
    if ext == "csv":
        rows = ["item;quantidade;valor", "Licença anual;10;1.200,00", "Suporte;1;800,00", "Treinamento;2;450,00"]
        return ("\n".join(rows) + "\n").encode("utf-8"), "text", "csv"
    return f"Arquivo de texto fictício: {name}\nGerado para o laboratório TRIADE.\n".encode("utf-8"), "text", "plain"


# ---------------------------------------------------------------- mensagens
def when(days_ago_max, days_ago_min=0):
    minutes = RND.randint(days_ago_min * 1440, days_ago_max * 1440)
    return NOW - timedelta(minutes=minutes)


def build(sender, to, subject, body, date, attachment=None, msgid=None, in_reply_to=None, references=None, html=False, cc=None):
    m = EmailMessage()
    m["From"] = f"{sender[0]} <{sender[1]}>"
    m["To"] = f"{to[0]} <{to[1]}>"
    if cc:
        m["Cc"] = f"{cc[0]} <{cc[1]}>"
    m["Subject"] = subject
    m["Date"] = format_datetime(date)
    m["Message-ID"] = msgid or make_msgid(domain=sender[1].split("@")[1])
    if in_reply_to:
        m["In-Reply-To"] = in_reply_to
        m["References"] = " ".join(references or [in_reply_to])
    m["X-Triade-Seed"] = "laboratorio"
    signature = f"\n\n--\n{sender[0]}\n{sender[1]}\n(mensagem fictícia gerada para o laboratório)"
    m.set_content(body + signature)
    if html:
        paragraphs = "".join(f"<p>{p}</p>" for p in body.split("\n\n"))
        m.add_alternative(
            f"<html><body style=\"font-family:Arial,sans-serif\">{paragraphs}"
            f"<p style=\"color:#666\">--<br>{sender[0]}<br>{sender[1]}</p></body></html>", subtype="html")
    if attachment:
        data, maintype, subtype = fake_attachment(attachment)
        m.add_attachment(data, maintype=maintype, subtype=subtype, filename=attachment)
    return m


def plan():
    """Retorna {conta: [(pasta, flags, data, EmailMessage)]} e lista de envios SMTP."""
    boxes = {k: [] for k in ACCOUNTS}

    for acc, topics in INBOX_TOPICS.items():
        me = ACCOUNTS[acc][:2]
        for i, (subject, body, att) in enumerate(topics):
            sender = PEOPLE[(i * 5 + len(acc)) % len(PEOPLE)]
            date = when(60, 0)
            flags = [] if i % 3 == 0 else ["\\Seen"]           # ~1/3 não lidas
            if i % 5 == 1:
                flags.append("\\Flagged")
            text = f"Olá,\n\n{body}\n\nFico à disposição.\n\nAtenciosamente,"
            boxes[acc].append(("INBOX", flags, date, build(sender, me, subject, text, date, att, html=(i % 2 == 0))))

        # conversa com respostas (INBOX + Sent)
        subject, person, turns, att = THREADS[acc]
        ids, date = [], when(20, 12)
        for n, text in enumerate(turns):
            from_me = n % 2 == 1
            sender, to = (me, person) if from_me else (person, me)
            msgid = make_msgid(domain=sender[1].split("@")[1])
            subj = subject if n == 0 else f"Re: {subject}"
            body = f"{text}\n\nAtenciosamente,"
            msg = build(sender, to, subj, body, date, att if n == 1 else None, msgid=msgid,
                        in_reply_to=ids[-1] if ids else None, references=list(ids))
            flags = ["\\Seen"] + (["\\Answered"] if not from_me and n < len(turns) - 1 else [])
            if n == len(turns) - 1 and not from_me:
                flags = []                                       # última resposta ainda não lida
            boxes[acc].append(("Sent" if from_me else "INBOX", flags, date, msg))
            ids.append(msgid)
            date += timedelta(hours=RND.randint(3, 30))

        for j, (subject, body) in enumerate(SPAM):
            sender = SPAMMERS[(j + len(acc)) % len(SPAMMERS)]
            d = when(30)
            boxes[acc].append(("Junk", [] if j == 0 else ["\\Seen"], d, build(sender, me, subject, body, d)))
        for subject, body in TRASH:
            d = when(90, 40)
            boxes[acc].append(("Trash", ["\\Seen"], d,
                               build(PEOPLE[RND.randrange(len(PEOPLE))], me, subject, body, d)))
        for subject, body in DRAFTS:
            d = when(5)
            boxes[acc].append(("Drafts", ["\\Seen", "\\Draft"], d,
                               build(me, PEOPLE[RND.randrange(len(PEOPLE))], subject, body, d)))
        # enviados avulsos
        for k in range(2):
            d = when(40, 1)
            to = PEOPLE[RND.randrange(len(PEOPLE))]
            boxes[acc].append(("Sent", ["\\Seen"], d, build(me, to, f"Retorno sobre a solicitação #{300 + k + len(acc)}",
                                                           "Olá,\n\nConforme combinado, segue o retorno sobre a solicitação.\n\nAtenciosamente,", d)))
        # pastas personalizadas
        for folder in EXTRA[acc]:
            d = when(120, 60)
            boxes[acc].append((folder, ["\\Seen"], d, build(PEOPLE[RND.randrange(len(PEOPLE))], me,
                                                            f"Arquivo: {folder.split('.')[-1]}",
                                                            f"Mensagem arquivada na pasta {folder}.", d, "anexo-arquivo.txt")))

    # mensagens internas: cópia no Sent do remetente + INBOX do destinatário (mesmo Message-ID)
    for a, b, subject, body in INTERNAL:
        d = when(15)
        sender, to = ACCOUNTS[a][:2], ACCOUNTS[b][:2]
        msgid = make_msgid(domain="triade.test")
        boxes[a].append(("Sent", ["\\Seen"], d, build(sender, to, subject, body, d, msgid=msgid)))
        boxes[b].append(("INBOX", [], d, build(sender, to, subject, body, d, msgid=msgid)))

    smtp = [("suporte", "admin", "Teste de entrega SMTP local", "Mensagem enviada via SMTP do GreenMail durante a carga inicial.")]
    return boxes, smtp


# ---------------------------------------------------------------- pior caso
def imap_utf7(name):
    """Nome de pasta em UTF-7 modificado (RFC 3501), para nomes com acento/CJK/emoji."""
    out, buf = [], ""
    def flush():
        if buf:
            b = buf.encode("utf-16-be")
            import base64
            out.append("&" + base64.b64encode(b).decode().rstrip("=").replace("/", ",") + "-")
    for ch in name:
        if 0x20 <= ord(ch) <= 0x7E:
            flush(); buf = ""
            out.append("&-" if ch == "&" else ch)
        else:
            buf += ch
    flush()
    return "".join(out)


LIMITES_FOLDERS = [
    "Clientes",
    "Clientes.Northwind Industries Holdings — Contratos, Aditivos e Notificações Extrajudiciais 2026",
    "Arquivo",
    "Arquivo.2026",
    "Arquivo.2026.Dezembro",
    "Arquivo.2026.Dezembro.Semana 49",
    "Arquivo.2026.Dezembro.Semana 49.Pendências do jurídico",
    "Benachrichtigungseinstellungen",
    "客户资料",
    "🚀 Lançamentos",
    "Vazia",
    "Uma",
    "Volume",
]

NORTHWIND = "northwind-industries-holdings.example.com"


def plan_limites():
    me = LIMITES[:2]
    box = []
    d = lambda days, h=9: (NOW - timedelta(days=days)).replace(hour=h, minute=14)

    def add(sender, subject, body, date, flags=(), atts=(), html=None, to=None, cc=None, folder="INBOX", prio=None):
        m = EmailMessage()
        m["From"] = f"{sender[0]} <{sender[1]}>" if sender[0] else sender[1]
        m["To"] = to or f"{me[0]} <{me[1]}>"
        if cc:
            m["Cc"] = cc
        m["Subject"] = subject
        m["Date"] = format_datetime(date)
        m["Message-ID"] = make_msgid(domain="limites.test")
        m["X-Triade-Seed"] = "limites"
        if prio:
            m["X-Priority"] = prio
        m.set_content(body)
        if html:
            m.add_alternative(html, subtype="html")
        for name in atts:
            data, maintype, subtype = fake_attachment(name)
            m.add_attachment(data, maintype=maintype, subtype=subtype, filename=name)
        box.append((folder, list(flags), date, m))

    aleks = ("Aleksandra Wiśniewska-Kowalczyk", f"aleksandra.wisniewska-kowalczyk@{NORTHWIND}")
    many_to = ", ".join(f"{n} <{e}>" for n, e in PEOPLE) + ", " + ", ".join(
        f"Equipe {i:02d} <equipe-{i:02d}@{NORTHWIND}>" for i in range(1, 25))

    # Os primeiros da lista são os mais novos: cada um quebra uma coisa diferente.
    add(aleks, "RES: ENC: RES: Proposta revisada de renovação do contrato anual de suporte e manutenção — versão final aprovada pelo jurídico (com anexos e aditivos)",
        "Prezados,\n\nSeguem os documentos revisados.\n\nAtenciosamente,\nAleksandra",
        d(0, 11), flags=["\\Flagged"], prio="1 (Highest)",
        atts=["Q3 Board Deck — FINAL (revised) v12 [approved by legal].pdf", "IMG_20250914_183022_HDR_portrait_edited_edited.png",
              "Contrato_Prestacao_Servicos_Suporte_Manutencao_Northwind_Industries_Holdings_2026_assinado.pdf",
              "aditivo-01.pdf", "aditivo-02.pdf", "aditivo-03.pdf", "planilha-precos.csv", "cronograma.csv",
              "notas.txt", "ata.pdf", "anexo-tecnico.pdf", "procuracao.pdf"],
        to=many_to, cc=many_to)
    add(("", f"bartholomew.fitzgerald@{NORTHWIND}"),
        "Benachrichtigungseinstellungen_Konfigurationsänderung_Kundenportal_Produktivumgebung_v2",
        "Sem nome de exibição: só o endereço.", d(0, 10))
    add(("J", "j@b.test"), "Ok", "ok", d(0, 9), flags=["\\Seen"])
    add(("王秀英", "wang.xiuying@kehu.example"), "季度报告已更新，请查收附件中的最终版本和财务摘要", "您好，\n\n附件是本季度的报告。", d(1), atts=["季度报告_最终版.pdf"])
    add(("نور الهدى عبد الرحمن", "nour@example.org"), "تقرير المبيعات الشهري للربع الثالث — النسخة النهائية", "مرحبا،\n\nمرفق التقرير.", d(1, 15))
    add(("Đặng Thị Ngọc Hân", "ngochan@example.org"), "Cập nhật lịch họp định kỳ hằng tuần của bộ phận kỹ thuật", "Chào anh chị,", d(2))
    add(("👩🏽‍💻 Priya", "priya@example.org"), "🚀 Lançamento confirmado 🎉✅ — equipe 👩🏽‍💻👨🏿‍🔧", "Tudo pronto! 🎉", d(2, 14), flags=["\\Seen", "\\Answered"])
    add(("Christopher Alexander Montgomery III", "cmontgomery@example.org"), "", "Mensagem sem assunto.", d(3), flags=["\\Seen"])
    add(("Seán O'Brien-Ó Súilleabháin", "sean.obrien@example.org"), "<script>alert(1)</script> & **negrito** &amp; <b>tag</b>", "Texto com <b>tags</b> & entidades &amp;.", d(3, 16))
    add(("Konstantin Oberhauser-Wettstein", "konstantin@example.org"), "Mensagem com data no futuro (relógio errado do remetente)", "Data em 2031.", datetime(2031, 3, 14, 9, 0, tzinfo=TZ), flags=["\\Seen"])
    add(("Sistema Legado", "noreply@legado.example"), "Data zero (1970-01-01)", "Timestamp zero.", datetime(1970, 1, 1, 0, 0, tzinfo=timezone.utc), flags=["\\Seen"])
    long_url = f"https://portal.{NORTHWIND}/workspaces/acme/projects/q3-launch/docs/9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f?tab=comments&filter=unresolved&highlight=true"
    wide = "".join(f"<td style='padding:8px;border:1px solid #ccc'>Coluna {i} com conteúdo</td>" for i in range(1, 13))
    add(("Newsletter Corporativa Northwind Industries Holdings", f"newsletter@{NORTHWIND}"), "Newsletter HTML com tabela larga, imagem panorâmica e link longo",
        "Versão texto.", d(4),
        html=f"<html><body><h1 style='font-size:40px'>Newsletter</h1><p>Acesse: <a href='{long_url}'>{long_url}</a></p>"
             f"<table style='width:1400px;border-collapse:collapse'><tr>{wide}</tr></table>"
             f"<p><img src='cid:none' width='4000' height='200' alt='banner panorâmico 4000x200'></p></body></html>")
    log = "2026-12-01T03:14:07.123Z ERROR [worker-07] " + "/var/lib/aplicacao/fila/processamento/" + "a" * 0 + "lote-9f8e7d6c5b4a4c3d8e2f1a0b9c8d7e6f/" * 6 + "falha.json"
    add(("Monitoramento", "alertas@monitor.example"), "Alerta: linha de log sem quebras", f"Log:\n{log}\n", d(5), flags=["\\Seen"])
    add(("María José de la Cruz y Fernández", "mj.cruz@example.org"), "Re: Re: Re: Re: Re: Re: Re: Re: Re: Re: Re: Re: Re: Re: Re: Re: Ajuste no cronograma", "Mais uma resposta.", d(6), flags=["\\Seen", "\\Answered", "$Forwarded"])

    # Pastas: hierarquia profunda, nomes longos, uma mensagem, volume.
    add(aleks, "Contrato principal", "Arquivado.", d(30), flags=["\\Seen"], folder="Clientes.Northwind Industries Holdings — Contratos, Aditivos e Notificações Extrajudiciais 2026")
    add(PEOPLE[0], "Pendência", "Arquivado.", d(10), folder="Arquivo.2026.Dezembro.Semana 49.Pendências do jurídico")
    add(PEOPLE[1], "A única mensagem desta pasta", "Uma só.", d(8), flags=["\\Seen"], folder="Uma")
    for i in range(1284):
        p = PEOPLE[i % len(PEOPLE)]
        add(p, f"Notificação automática nº {i + 1:04d} — processamento em lote", "Mensagem de volume.", d(i // 40 + 1, 8 + i % 10), folder="Volume")
    return box


def seed_limites():
    if not LIMITES[2]:
        raise SystemExit("LAB_PASS_LIMITES não definido (.env).")
    reset("limites")
    imap = connect("limites")
    for f in SPECIAL + LIMITES_FOLDERS:
        ensure_folder(imap, imap_utf7(f))
    n = 0
    for folder, flags, date, msg in sorted(plan_limites(), key=lambda x: x[2]):
        typ, resp = imap.append(f'"{imap_utf7(folder)}"', "(" + " ".join(flags) + ")",
                                imaplib.Time2Internaldate(date), msg.as_bytes())
        if typ != "OK":
            raise SystemExit(f"APPEND falhou em limites/{folder}: {resp}")
        n += 1
    for f in sorted(list_folders(imap)):
        print(f"  {f} = {count(imap, f)}")
    imap.logout()
    print(f"Conta de pior caso: {LIMITES[1]} ({n} mensagens).")


# ---------------------------------------------------------------- IMAP
def connect(acc, retries=40):
    _, email, password = LIMITES if acc == "limites" else ACCOUNTS[acc]
    for attempt in range(retries):
        try:
            imap = imaplib.IMAP4(IMAP_HOST, IMAP_PORT)
            imap.login(email, password)
            return imap
        except (OSError, imaplib.IMAP4.error) as exc:
            if attempt == retries - 1:
                raise SystemExit(f"Falha ao conectar no IMAP como {email}: {exc}")
            time.sleep(2)


def list_folders(imap):
    typ, data = imap.list()
    names = []
    for line in data or []:
        if not line:
            continue
        s = line.decode()
        name = s.rsplit(' "." ', 1)[-1].strip().strip('"') if ' "." ' in s else s.split()[-1].strip('"')
        names.append(name)
    return names


def ensure_folder(imap, name):
    if name.upper() != "INBOX":
        imap.create(f'"{name}"')
        imap.subscribe(f'"{name}"')


def count(imap, folder):
    typ, data = imap.select(f'"{folder}"', readonly=True)
    return int(data[0]) if typ == "OK" else -1


def reset(acc):
    imap = connect(acc)
    for f in sorted(list_folders(imap), key=len, reverse=True):
        if imap.select(f'"{f}"')[0] == "OK":
            imap.store("1:*", "+FLAGS.SILENT", "(\\Deleted)")
            imap.expunge()
        if imap.state == "SELECTED":
            imap.close()
        if f.upper() != "INBOX" and f not in SPECIAL:
            imap.unsubscribe(f'"{f}"')
            imap.delete(f'"{f}"')
    imap.logout()


def report():
    total = 0
    for acc in ACCOUNTS:
        imap = connect(acc)
        parts = []
        for f in sorted(list_folders(imap)):
            n = count(imap, f)
            total += max(n, 0)
            parts.append(f"{f}={n}")
        imap.logout()
        print(f"  {ACCOUNTS[acc][1]:<24} " + "  ".join(parts))
    print(f"  TOTAL de mensagens: {total}")
    return total


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--reset", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--limites", action="store_true")
    ap.add_argument("--se-vazia", action="store_true", help="com --limites: não recria se já houver mensagens")
    args = ap.parse_args()

    if args.check:
        report()
        return 0

    if args.limites:
        if args.se_vazia:
            imap = connect("limites")
            n = count(imap, "INBOX")
            imap.logout()
            if n > 0:
                print(f"Conta de pior caso já populada ({n} mensagens na INBOX).")
                return 0
        seed_limites()
        return 0

    if args.reset:
        print("Limpando caixas...")
        for acc in ACCOUNTS:
            reset(acc)
    else:
        imap = connect("admin")
        n = count(imap, "INBOX")
        imap.logout()
        if n > 0:
            print(f"Caixas já populadas (admin INBOX={n}). Use --reset para recriar.")
            report()
            return 0

    boxes, smtp = plan()
    appended = 0
    for acc, items in boxes.items():
        imap = connect(acc)
        for folder in SPECIAL + EXTRA[acc]:
            ensure_folder(imap, folder)
        for folder, flags, date, msg in sorted(items, key=lambda x: x[2]):
            typ, resp = imap.append(f'"{folder}"', "(" + " ".join(flags) + ")",
                                    imaplib.Time2Internaldate(date), msg.as_bytes())
            if typ != "OK":
                raise SystemExit(f"APPEND falhou em {acc}/{folder}: {resp}")
            appended += 1
        imap.logout()
    print(f"{appended} mensagens adicionadas via IMAP APPEND.")

    for a, b, subject, body in smtp:
        sender, to = ACCOUNTS[a], ACCOUNTS[b]
        msg = build(sender[:2], to[:2], subject, body, NOW)
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=20) as s:
            s.login(sender[1], sender[2])
            s.send_message(msg)
    print(f"{len(smtp)} mensagem(ns) enviada(s) via SMTP local.")
    time.sleep(1)
    report()
    return 0


if __name__ == "__main__":
    sys.exit(main())
