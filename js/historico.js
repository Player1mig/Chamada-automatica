const lista = document.getElementById("lista");
const vazio = document.getElementById("vazio");
const contador = document.getElementById("contador");
const buscaNome = document.getElementById("busca-nome");
const filtroSala = document.getElementById("filtro-sala");
const filtroPeriodo = document.getElementById("filtro-periodo");
const filtroData = document.getElementById("filtro-data");
const btnLimpar = document.getElementById("limpar");
const btnPdf = document.getElementById("baixar-pdf");

let registros = [];
let visiveisAtuais = []; // o que está na tela agora (o PDF usa esta lista)

// tira acentos e maiúsculas: "José" e "jose" ficam iguais na busca
function normalizar(texto) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// 2026-11-23 -> 23/11/2026
function formatarData(data) {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

// data de hoje (ou de alguns dias atrás) no formato 2026-11-23
function dataLocal(diasAtras) {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

// ordena as salas: 1°A, 1°B, 2°A... e "Sem sala" por último
function chaveSala(sala) {
  if (sala === "Sem sala") return [999, ""];
  const [serie, letra] = sala.split("°");
  return [parseInt(serie, 10), letra];
}

function compararSalas(a, b) {
  const [serieA, letraA] = chaveSala(a);
  const [serieB, letraB] = chaveSala(b);
  return serieA - serieB || letraA.localeCompare(letraB);
}

// texto onde a busca procura: nome + série ("3°b" e "3b")
function textoDeBusca(registro) {
  const sala = normalizar(registro.sala);
  return `${normalizar(registro.nome)} ${sala} ${sala.replace("°", "")}`;
}

function passaNoPeriodo(registro) {
  // se escolheu uma data específica, ela vale no lugar do período
  if (filtroData.value) return registro.data === filtroData.value;

  switch (filtroPeriodo.value) {
    case "hoje":
      return registro.data === dataLocal(0);
    case "7":
      return registro.data >= dataLocal(6);
    case "30":
      return registro.data >= dataLocal(29);
    default:
      return true;
  }
}

function criarCartao(registro) {
  const item = document.createElement("li");
  item.className = "cartao";

  const foto = document.createElement("img");
  foto.src = registro.foto;
  foto.alt = registro.nome;

  const id = document.createElement("span");
  id.className = "id";
  id.textContent = `#${registro.id}`;

  const nome = document.createElement("span");
  nome.className = "nome";
  nome.textContent = registro.nome;

  const sala = document.createElement("span");
  sala.className = "sala";
  sala.textContent = registro.sala;

  const hora = document.createElement("span");
  hora.className = "hora";
  hora.textContent = registro.hora;

  item.append(foto, id, nome, sala, hora);
  return item;
}

function montarFiltroSalas() {
  const salas = [...new Set(registros.map((r) => r.sala))].sort(compararSalas);
  salas.forEach((sala) => {
    const opcao = document.createElement("option");
    opcao.value = sala;
    opcao.textContent = sala;
    filtroSala.appendChild(opcao);
  });
}

function desenhar() {
  // cada palavra digitada precisa aparecer no nome ou na série
  const palavras = normalizar(buscaNome.value)
    .replace(/[°º]/g, "")
    .split(/\s+/)
    .filter(Boolean);

  const visiveis = registros.filter((r) => {
    const texto = textoDeBusca(r);
    if (!palavras.every((p) => texto.includes(p))) return false;
    if (filtroSala.value !== "todas" && r.sala !== filtroSala.value) return false;
    return passaNoPeriodo(r);
  });

  visiveisAtuais = visiveis;

  lista.innerHTML = "";
  vazio.classList.toggle("oculto", visiveis.length > 0);
  contador.textContent = `${visiveis.length} registro(s)`;

  // agrupa por dia (os registros já vêm do mais novo para o mais antigo)
  let dataAtual = null;
  let ul = null;

  visiveis.forEach((r) => {
    if (r.data !== dataAtual) {
      dataAtual = r.data;

      const titulo = document.createElement("h2");
      titulo.className = "titulo-data";
      titulo.textContent = formatarData(r.data);

      ul = document.createElement("ul");
      lista.append(titulo, ul);
    }
    ul.appendChild(criarCartao(r));
  });
}

// texto dos filtros ativos, para aparecer no cabeçalho do PDF
function descreverFiltros() {
  const partes = [];
  if (buscaNome.value.trim()) partes.push(`busca "${buscaNome.value.trim()}"`);
  if (filtroSala.value !== "todas") partes.push(`série ${filtroSala.value}`);

  if (filtroData.value) {
    partes.push(`data ${formatarData(filtroData.value)}`);
  } else if (filtroPeriodo.value !== "todos") {
    const textos = { hoje: "hoje", 7: "últimos 7 dias", 30: "últimos 30 dias" };
    partes.push(textos[filtroPeriodo.value]);
  }
  return partes.length ? partes.join(" | ") : "nenhum (todos os registros)";
}

function baixarPdf() {
  if (!visiveisAtuais.length) {
    alert("Não há registros para baixar com os filtros atuais.");
    return;
  }
  if (!window.jspdf) {
    alert("Não foi possível carregar o gerador de PDF. Recarregue a página.");
    return;
  }

  const doc = new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const agora = new Date();
  const geradoEm = agora.toLocaleString("pt-BR");

  doc.setFontSize(18);
  doc.setTextColor(40);
  doc.text("Histórico de presenças", 14, 18);

  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Gerado em ${geradoEm}`, 14, 25);
  const filtros = doc.splitTextToSize(`Filtros: ${descreverFiltros()}`, 180);
  doc.text(filtros, 14, 30);
  const yTabela = 30 + filtros.length * 5 + 3;
  doc.text(`${visiveisAtuais.length} registro(s)`, 14, yTabela);

  doc.autoTable({
    startY: yTabela + 4,
    head: [["Data", "Hora", "ID", "Nome", "Série"]],
    body: visiveisAtuais.map((r) => [formatarData(r.data), r.hora, r.id, r.nome, r.sala]),
    styles: { fontSize: 10, cellPadding: 2.5 },
    headStyles: { fillColor: [142, 63, 214], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 238, 251] },
    margin: { left: 14, right: 14 },
  });

  // numeração das páginas
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`Página ${i} de ${total}`, 105, 290, { align: "center" });
  }

  const dia = dataLocal(0);
  doc.save(`historico-presencas-${dia}.pdf`);
}

async function carregarHistorico() {
  try {
    const resposta = await fetch("/api/historico");
    registros = await resposta.json();
    montarFiltroSalas();
    desenhar();
  } catch (erro) {
    console.error(erro);
    vazio.textContent = "Não foi possível carregar o histórico.";
    vazio.classList.remove("oculto");
  }
}

buscaNome.addEventListener("input", desenhar);
filtroSala.addEventListener("change", desenhar);
filtroPeriodo.addEventListener("change", desenhar);
filtroData.addEventListener("change", desenhar);

btnPdf.addEventListener("click", baixarPdf);

btnLimpar.addEventListener("click", () => {
  buscaNome.value = "";
  filtroSala.value = "todas";
  filtroPeriodo.value = "todos";
  filtroData.value = "";
  desenhar();
});

carregarHistorico();