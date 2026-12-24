import { excluirMinhaConta, exportarMeusDadosBlob } from "../api.js";
import { definirNovaSenha, sair } from "../auth.js";
import { abrirFolha } from "../components/folha.js";
import { criarElemento, criarIcone, mostrarToast } from "../components/ui.js";
import { limparDadosLocais } from "../offline.js";
import { navegarPara } from "../router.js";

function criarCampoSenhaConfig(id, rotulo) {
  let visivel = false;
  const input = criarElemento("input", {
    id,
    type: "password",
    autocomplete: "new-password",
    minlength: "6",
    required: true,
  });

  const btnOlho = criarElemento(
    "button",
    {
      type: "button",
      className: "btn-toggle-senha",
      "aria-label": "Mostrar senha",
      "aria-pressed": "false",
      onClick: () => {
        visivel = !visivel;
        input.type = visivel ? "text" : "password";
        btnOlho.setAttribute("aria-label", visivel ? "Ocultar senha" : "Mostrar senha");
        btnOlho.setAttribute("aria-pressed", visivel ? "true" : "false");
        btnOlho.replaceChildren(criarIcone(visivel ? "eyeOff" : "eye"));
      },
    },
    [criarIcone("eye")]
  );

  const grupo = criarElemento("div", { className: "campo" }, [
    criarElemento("label", { for: id, textContent: rotulo }),
    criarElemento("div", { className: "campo-senha-wrap" }, [input, btnOlho]),
  ]);

  return { grupo, input };
}

export function renderizarConfiguracoes(container) {
  let salvandoSenha = false;
  let erroSenha = "";
  let sucessoSenha = "";
  let exportando = false;

  const blocoSenha = criarElemento("section", { className: "cartao" });

  function desenharBlocoSenha() {
    blocoSenha.replaceChildren();
    const campoNova = criarCampoSenhaConfig("config-nova-senha", "Nova senha");
    const campoConfirma = criarCampoSenhaConfig("config-confirmar-senha", "Confirmar nova senha");

    const formSenha = criarElemento("form", { className: "login-form", novalidate: true }, [
      criarElemento("div", { className: "faixa-secao", textContent: "Alterar senha" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Defina uma nova senha para sua conta (mínimo de 6 caracteres).",
      }),
      criarElemento("div", { className: "grade-form grade-form-2" }, [
        campoNova.grupo,
        campoConfirma.grupo,
      ]),
      erroSenha
        ? criarElemento("div", { className: "alerta alerta-erro", role: "alert", textContent: erroSenha })
        : null,
      sucessoSenha
        ? criarElemento("div", { className: "alerta alerta-sucesso", role: "status", textContent: sucessoSenha })
        : null,
      criarElemento("div", { className: "acoes-linha" }, [
        criarElemento("button", {
          type: "submit",
          className: "btn btn-primario",
          disabled: salvandoSenha,
          textContent: salvandoSenha ? "Atualizando..." : "Atualizar senha",
        }),
      ]),
    ]);

    formSenha.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      erroSenha = "";
      sucessoSenha = "";
      const nova = campoNova.input.value;
      const confirma = campoConfirma.input.value;

      if (nova.length < 6) {
        erroSenha = "A nova senha deve ter pelo menos 6 caracteres.";
        desenharBlocoSenha();
        return;
      }
      if (nova !== confirma) {
        erroSenha = "As senhas não conferem.";
        desenharBlocoSenha();
        return;
      }
      if (!navigator.onLine) {
        erroSenha = "É necessário estar conectado à internet para alterar a senha.";
        desenharBlocoSenha();
        return;
      }

      salvandoSenha = true;
      desenharBlocoSenha();
      try {
        await definirNovaSenha(nova);
        sucessoSenha = "Senha atualizada com sucesso.";
        mostrarToast("Senha atualizada com sucesso.");
      } catch (e) {
        erroSenha = e.message || "Não foi possível atualizar a senha.";
      } finally {
        salvandoSenha = false;
        desenharBlocoSenha();
      }
    });

    blocoSenha.appendChild(formSenha);
  }

  function abrirConfirmacaoExclusao() {
    if (!navigator.onLine) {
      mostrarToast("Conecte-se à internet para excluir sua conta.");
      return;
    }

    let folha = null;
    let excluindo = false;

    const inputConfirm = criarElemento("input", {
      id: "confirmar-exclusao-conta",
      type: "text",
      placeholder: "Digite EXCLUIR",
      autocomplete: "off",
    });
    const erroExclusao = criarElemento("div", {
      className: "alerta alerta-erro",
      role: "alert",
      hidden: true,
    });
    const btnConfirmar = criarElemento("button", {
      type: "submit",
      form: "form-excluir-conta",
      className: "btn btn-perigo-solido",
      textContent: "Excluir definitivamente",
    });

    const formExclusao = criarElemento("form", { id: "form-excluir-conta", className: "login-form" }, [
      criarElemento("p", {
        className: "texto-suave",
        textContent:
          "Esta ação apaga permanentemente todos os seus relatórios, lançamentos, anotações e emissões. Recomendamos exportar um backup JSON antes.",
      }),
      criarElemento("div", { className: "campo" }, [
        criarElemento("label", {
          for: "confirmar-exclusao-conta",
          textContent: "Digite EXCLUIR para confirmar",
        }),
        inputConfirm,
      ]),
      erroExclusao,
    ]);

    formExclusao.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (excluindo) return;
      erroExclusao.hidden = true;
      if (inputConfirm.value.trim().toUpperCase() !== "EXCLUIR") {
        erroExclusao.textContent = "Digite EXCLUIR exatamente para confirmar.";
        erroExclusao.hidden = false;
        return;
      }

      excluindo = true;
      btnConfirmar.disabled = true;
      btnConfirmar.textContent = "Excluindo...";
      try {
        await excluirMinhaConta();
        await limparDadosLocais();
        await sair();
        if (folha) folha.fechar();
        mostrarToast("Conta e dados excluídos.");
        navegarPara("/login");
      } catch (err) {
        erroExclusao.textContent = err.message || "Não foi possível excluir a conta.";
        erroExclusao.hidden = false;
        excluindo = false;
        btnConfirmar.disabled = false;
        btnConfirmar.textContent = "Excluir definitivamente";
      }
    });

    const rodape = criarElemento("div", { className: "acoes-linha" }, [
      criarElemento("button", {
        type: "button",
        className: "btn btn-secundario",
        textContent: "Cancelar",
        onClick: () => folha && folha.fechar(),
      }),
      btnConfirmar,
    ]);

    folha = abrirFolha({
      id: "sheet-excluir-conta",
      titulo: "Excluir conta",
      corpo: formExclusao,
      rodape,
      elementoFocoInicial: inputConfirm,
    });
  }

  const btnExportar = criarElemento(
    "button",
    {
      type: "button",
      className: "btn btn-secundario",
      onClick: async () => {
        if (exportando) return;
        if (!navigator.onLine) {
          mostrarToast("Conecte-se à internet para exportar seus dados.");
          return;
        }
        exportando = true;
        btnExportar.disabled = true;
        btnExportar.textContent = "Exportando...";
        try {
          const blob = await exportarMeusDadosBlob();
          const url = URL.createObjectURL(blob);
          const hoje = new Date().toISOString().slice(0, 10);
          const link = document.createElement("a");
          link.href = url;
          link.download = `simpresb-backup-${hoje}.json`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
          mostrarToast("Backup JSON baixado.");
        } catch (e) {
          mostrarToast(e.message || "Não foi possível exportar seus dados.");
        } finally {
          exportando = false;
          btnExportar.disabled = false;
          btnExportar.replaceChildren(criarIcone("download", "icone-sm"), "Exportar meus dados (JSON)");
        }
      },
    },
    [criarIcone("download", "icone-sm"), "Exportar meus dados (JSON)"]
  );

  const btnExcluir = criarElemento("button", {
    type: "button",
    className: "btn btn-perigo",
    textContent: "Excluir minha conta",
    onClick: abrirConfirmacaoExclusao,
  });

  const blocoPrivacidade = criarElemento("section", { className: "cartao" }, [
    criarElemento("div", { className: "faixa-secao", textContent: "Dados e Privacidade (LGPD)" }),
    criarElemento("p", {
      className: "texto-suave",
      textContent:
        "Baixe uma cópia completa dos seus dados em JSON (recomendado como backup periódico) ou exclua permanentemente sua conta.",
    }),
    criarElemento("div", { className: "acoes-linha" }, [btnExportar, btnExcluir]),
  ]);

  container.replaceChildren(
    criarElemento("header", { className: "pagina-cabecalho" }, [
      criarElemento("h1", { textContent: "Configurações" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Segurança da conta, backup pessoal e privacidade.",
      }),
    ]),
    blocoSenha,
    blocoPrivacidade
  );

  desenharBlocoSenha();
}
