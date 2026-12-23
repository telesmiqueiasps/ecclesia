from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

from app.core.errors import AppError

TEMPLATE_DIR = Path(__file__).resolve().parent.parent / "templates" / "relatorio"
ASSETS_DIR = TEMPLATE_DIR / "assets"

SECOES_META = [
    {
        "letra": "A",
        "titulo": "Liderança Pastoral",
        "epigrafe": "Guia-me pelas veredas da justiça",
        "tutorial": "Avalie e planeje sua liderança junto à Igreja, Sociedades Internas, Ministérios, Junta Diaconal, Conselho e Concílios da IPB, de maneira a expressar o bom governo de Cristo sobre a sua Igreja.",
        "p1_label": "1. Que desafios e carências da liderança da Igreja (ou de sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?",
        "p2_label": "2. Como você procurou atuar na liderança pastoral frente a esses desafios?",
        "p4_label": "4. Que iniciativas você pode planejar para o próximo ano, visando este amadurecimento específico da Igreja? (Pense em atualizar uma filosofia ministerial da igreja, treinar e envolver lideranças, aprimorar processos etc. Seja específico.).",
        "p5_label": "5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal para uma liderança mais efetiva? (Pense em aprimorar dons e habilidades ou superar deficiências na sua liderança. Seja específico.).",
    },
    {
        "letra": "B",
        "titulo": "Nutrição Espiritual",
        "epigrafe": "Ele me faz repousar em pastos verdejantes.",
        "tutorial": "Avalie e planeje sua atuação no ensino cristocêntrico da Palavra de Deus, junto à Igreja e a outros grupos, visando promover a santidade, unidade, serviço e evangelização.",
        "p1_label": "1. Que desafios e carências no aprendizado bíblico-cristocêntrico da Igreja (ou de sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?",
        "p2_label": "2. Como você procurou atuar como pastor-mestre, frente a esses desafios?",
        "p4_label": "4. Que iniciativas você pode planejar para o próximo ano, visando este amadurecimento específico da Igreja? (Pense, por exemplo, num plano de leitura bíblica anual, em uma temática de ensino para a Igreja no Púlpito, EBD e Sociedades Internas, divulgação de literatura reformada na Igreja, como promover santidade, evangelismo, discipulado etc.).",
        "p5_label": "5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal, para um ensino bíblico-reformado ainda mais consistente e influente? (Pense em sua devocional, estudo, uso do tempo, finanças, sexualidade, relacionamentos, temperamento, família, saúde, leituras, congressos, cursos etc.).",
    },
    {
        "letra": "C",
        "titulo": "Assistência Pastoral",
        "epigrafe": "Porque tu estás comigo",
        "tutorial": "Avalie e planeje seu cuidado com o rebanho, em termos de visitas (enfermos, idosos, desviados), aconselhamento bíblico, intercessão etc.",
        "p1_label": "1. Que desafios e carências na assistência da Igreja (ou de sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?",
        "p2_label": "2. Como você procurou atuar pessoalmente frente a esses desafios, bem como envolver todo o Conselho no cuidado pastoral? (Presbíteros são pastores: 1 Pe 5.1-4)",
        "p4_label": "4. Que iniciativas você pode planejar para o próximo ano, visando intensificar o cuidado pastoral da Igreja? (Pense em planejar a visitação de toda a igreja com o apoio do Conselho e Junta Diaconal, em estimular o aconselhamento bíblico com você e irmãos capacitados, estimular a oração na igreja etc. Seja específico.).",
        "p5_label": "5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal para uma assistência pastoral mais efetiva?",
    },
    {
        "letra": "D",
        "titulo": "Proteção Pastoral",
        "epigrafe": "Preparas-me uma mesa na presença dos meus adversários",
        "tutorial": "Avalie e planeje ações frente aos riscos para a unidade e a pureza da Igreja, aos falsos ensinos, a apostasia espiritual etc.",
        "p1_label": "1. Que desafios e riscos para a Igreja (ou para sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?",
        "p2_label": "2. Como você procurou atuar na proteção do rebanho, frente a essas ameaças?",
        "p4_label": "4. Que iniciativas você pode planejar para o próximo ano, visando este amadurecimento específico da Igreja? (Pense em promover a participação consciente na Ceia do Senhor, a valorização da disciplina eclesiástica, pregações, seminários, literatura apologética. Seja específico.).",
        "p5_label": "5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal para uma vigilância mais efetiva? (Pense em cursos, congressos, vídeos, em reforçar os fundamentos bíblicos e constitucionais da disciplina junto ao Conselho etc. Seja específico.).",
    },
]

_jinja_env = Environment(
    loader=FileSystemLoader(str(TEMPLATE_DIR)),
    autoescape=select_autoescape(["html", "xml"]),
)


def _formatar_data_br(valor: str | None) -> str:
    if not valor:
        return ""
    partes = str(valor).strip().split("-")
    if len(partes) == 3:
        return f"{partes[2]}/{partes[1]}/{partes[0]}"
    return str(valor)


def _resolver_asset_uri(nome_arquivo: str) -> str | None:
    caminho = ASSETS_DIR / nome_arquivo
    if caminho.is_file():
        return caminho.resolve().as_uri()
    return None


def renderizar_html_relatorio(snapshot: dict, eh_rascunho: bool) -> str:
    ident = snapshot.get("identificacao") or {}
    campo = snapshot.get("campo") or {}
    avaliacoes = snapshot.get("avaliacoes") or {}
    totais = snapshot.get("totais") or {}

    secoes_contexto = []
    for meta in SECOES_META:
        secoes_contexto.append(
            {
                **meta,
                "valores": avaliacoes.get(meta["letra"]) or {},
            }
        )

    template = _jinja_env.get_template("relatorio.html")
    return template.render(
        dados=snapshot,
        ident=ident,
        totais=totais,
        secoes=secoes_contexto,
        eh_rascunho=eh_rascunho,
        aniversario_fmt=_formatar_data_br(ident.get("aniversario")),
        data_assinatura_fmt=_formatar_data_br(snapshot.get("data_assinatura")),
        filhos_fmt=", ".join(ident.get("filhos") or []),
        igrejas_fmt="; ".join(campo.get("igrejas") or []),
        congregacoes_fmt="; ".join(campo.get("congregacoes") or []),
        outros_descricoes_fmt="; ".join(snapshot.get("outros_descricoes") or []),
        banner_uri=_resolver_asset_uri("banner.png"),
        logo_uri=_resolver_asset_uri("logo_ipb.png") or _resolver_asset_uri("logo.png"),
    )


def gerar_pdf_bytes(snapshot: dict, eh_rascunho: bool) -> bytes:
    html = renderizar_html_relatorio(snapshot, eh_rascunho=eh_rascunho)
    try:
        from weasyprint import HTML
    except Exception as exc:
        raise AppError(
            "WeasyPrint não está disponível neste ambiente para geração de PDF.",
            codigo="pdf_indisponivel",
            status_code=503,
        ) from exc

    return HTML(string=html, base_url=str(TEMPLATE_DIR)).write_pdf()
