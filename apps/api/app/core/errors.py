from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class AppError(Exception):
    def __init__(self, mensagem: str, codigo: str = "erro_aplicacao", status_code: int = 400):
        super().__init__(mensagem)
        self.mensagem = mensagem
        self.codigo = codigo
        self.status_code = status_code


class NaoAutorizadoError(AppError):
    def __init__(self, mensagem: str = "Não autorizado."):
        super().__init__(mensagem=mensagem, codigo="nao_autorizado", status_code=401)


class ProibidoError(AppError):
    def __init__(self, mensagem: str = "Acesso negado."):
        super().__init__(mensagem=mensagem, codigo="proibido", status_code=403)


class NaoEncontradoError(AppError):
    def __init__(self, mensagem: str = "Recurso não encontrado."):
        super().__init__(mensagem=mensagem, codigo="nao_encontrado", status_code=404)


class ConflitoError(AppError):
    def __init__(self, mensagem: str = "Conflito de estado."):
        super().__init__(mensagem=mensagem, codigo="conflito", status_code=409)


def registrar_tratadores_erro(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def tratar_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"erro": exc.mensagem, "codigo": exc.codigo},
        )
