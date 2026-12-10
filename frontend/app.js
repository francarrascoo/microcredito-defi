/* global ethers, APP_CONFIG */
const C = window.APP_CONFIG;
const ABI_POOL = [
  "function owner() view returns (address)",
  "function borrower() view returns (address)",
  "function estadoPrestamo() view returns (uint8)",
  "function montoColateral() view returns (uint256)",
  "function montoCredito() view returns (uint256)",
  "function timestampLimite() view returns (uint256)",
  "function depositarColateralYTomarCredito(uint256 _montoCredito,uint256 _duracionSegundos) payable",
  "function pagarPrestamo()",
  "function liquidarGarantia()",
  "event ColateralDepositado(address indexed prestatario,uint256 cantidadEth,uint256 cantidadCredito,uint256 limiteTiempo)",
  "event PrestamoPagado(address indexed prestatario,uint256 cantidadReembolsadaEth)",
  "event GarantiaLiquidada(address indexed liquidador,uint256 cantidadEthLiquidada)",
];
const ABI_TOKEN = [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function mint(address,uint256)",
];
const ESTADOS = ["INACTIVO", "ACTIVO", "PAGADO", "LIQUIDADO"];
const $ = (id) => document.getElementById(id);
const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
const f = (v, d = 4) => Number(ethers.formatEther(v)).toLocaleString("es-CL", { maximumFractionDigits: d });

let provider, signer, cuenta, pool, token, poolRO, tokRO;

function aviso(txt, tipo = "info") { const m = $("msg"); m.textContent = txt; m.className = tipo; if (tipo !== "info") setTimeout(() => (m.className = ""), 9000); }
function errTxt(e) { return (e?.reason || e?.shortMessage || e?.info?.error?.message || e?.message || String(e)).slice(0, 220); }
async function run(titulo, fn) {
  try { aviso(`${titulo}… confirma en tu wallet`); await fn(); aviso(`${titulo}: listo ✔`, "ok"); await refrescar(); }
  catch (e) { aviso(`${titulo}: ${errTxt(e)}`, "err"); }
}

async function conectar() {
  if (!window.ethereum) return aviso("No se detectó MetaMask u otra wallet.", "err");
  provider = new ethers.BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const net = await provider.getNetwork();
  if (Number(net.chainId) !== C.chainId) {
    try { await provider.send("wallet_switchEthereumChain", [{ chainId: "0x" + C.chainId.toString(16) }]); }
    catch { return aviso(`Cambia tu wallet a la red ${C.red} (chainId ${C.chainId}).`, "err"); }
    provider = new ethers.BrowserProvider(window.ethereum);
  }
  signer = await provider.getSigner();
  cuenta = await signer.getAddress();
  pool = new ethers.Contract(C.pool, ABI_POOL, signer);
  token = new ethers.Contract(C.token, ABI_TOKEN, signer);
  poolRO = new ethers.Contract(C.pool, ABI_POOL, provider);
  tokRO = new ethers.Contract(C.token, ABI_TOKEN, provider);
  $("btnConectar").textContent = short(cuenta);
  $("red").textContent = `${C.red} · ${C.chainId}`;
  window.ethereum.on?.("accountsChanged", () => location.reload());
  window.ethereum.on?.("chainChanged", () => location.reload());
  await refrescar();
}

async function refrescar() {
  if (!signer) return;
  const [owner, borrower, estado, colat, credito, limite, balEth, balTok, liq] = await Promise.all([
    poolRO.owner(), poolRO.borrower(), poolRO.estadoPrestamo(), poolRO.montoColateral(), poolRO.montoCredito(),
    poolRO.timestampLimite(), provider.getBalance(cuenta), tokRO.balanceOf(cuenta), tokRO.balanceOf(C.pool),
  ]);
  const est = ESTADOS[Number(estado)], activo = est === "ACTIVO";
  const esOwner = owner.toLowerCase() === cuenta.toLowerCase();
  const esBorrower = borrower.toLowerCase() === cuenta.toLowerCase();
  $("owner").textContent = short(owner) + (esOwner ? " (tú)" : "");
  $("borrower").textContent = borrower === ethers.ZeroAddress ? "—" : short(borrower) + (esBorrower ? " (tú)" : "");
  $("poolAddr").textContent = short(C.pool); $("tokAddr").textContent = short(C.token);
  $("liquidez").textContent = `${f(liq, 2)} TCRED`;
  $("cuenta").textContent = short(cuenta);
  $("balEth").textContent = `${f(balEth)} ETH`; $("balTok").textContent = `${f(balTok, 2)} TCRED`;
  $("estado").textContent = est; $("estado").className = "badge " + est;
  $("cColat").textContent = activo ? `${f(colat)} ETH` : "—";
  $("cCredito").textContent = activo ? `${f(credito, 2)} TCRED` : "—";
  $("cVence").textContent = activo ? new Date(Number(limite) * 1000).toLocaleString("es-CL") : "—";
  $("btnFaucet").disabled = false;
  $("btnPedir").disabled = activo;
  $("btnPagar").disabled = !(activo && esBorrower);
  $("btnLiquidar").disabled = !(activo && esOwner);
  await cargarEventos();
}

async function cargarEventos() {
  const filtros = [pool.filters.ColateralDepositado(), pool.filters.PrestamoPagado(), pool.filters.GarantiaLiquidada()];
  const logs = (await Promise.all(filtros.map((x) => poolRO.queryFilter(x, C.desdeBloque || 0)))).flat();
  logs.sort((a, b) => b.blockNumber - a.blockNumber || b.index - a.index);
  const ul = $("log"); ul.replaceChildren();
  if (!logs.length) { const li = document.createElement("li"); li.className = "hint"; li.textContent = "Aún no hay eventos."; ul.append(li); return; }
  for (const l of logs.slice(0, 30)) {
    const a = l.args, li = document.createElement("li");
    const texto = {
      ColateralDepositado: () => `${short(a.prestatario)} depositó ${f(a.cantidadEth)} ETH y recibió ${f(a.cantidadCredito, 2)} TCRED`,
      PrestamoPagado: () => `${short(a.prestatario)} pagó y recuperó ${f(a.cantidadReembolsadaEth)} ETH`,
      GarantiaLiquidada: () => `${short(a.liquidador)} liquidó ${f(a.cantidadEthLiquidada)} ETH de garantía`,
    }[l.fragment.name];
    li.textContent = `#${l.blockNumber} · ` + texto();
    ul.append(li);
  }
}

if (C.colateral) $("colat").value = C.colateral;
$("btnConectar").onclick = conectar;
$("btnFaucet").onclick = () => run("Acuñar TCRED", async () => (await token.mint(cuenta, ethers.parseEther("100"))).wait());
$("btnPedir").onclick = () => run("Pedir crédito", async () => {
  const seg = Math.round(parseFloat($("plazo").value) * 60);
  await (await pool.depositarColateralYTomarCredito(ethers.parseEther($("monto").value), seg, { value: ethers.parseEther($("colat").value) })).wait();
});
$("btnPagar").onclick = () => run("Pagar crédito", async () => {
  await (await token.approve(C.pool, await poolRO.montoCredito())).wait();
  await (await pool.pagarPrestamo()).wait();
});
$("btnLiquidar").onclick = () => run("Liquidar", async () => (await pool.liquidarGarantia()).wait());
