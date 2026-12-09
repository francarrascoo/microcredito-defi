import { describe, it, beforeEach } from "node:test";
import assert from "node:assert";
import hre from "hardhat";

async function revierte(promise, texto) {
  await assert.rejects(promise, (e) => {
    assert.ok(String(e.message).includes(texto), `Se esperaba "${texto}", fue: ${e.message}`);
    return true;
  });
}

describe("MicroCreditoColateral: validaciones de los TODO", () => {
  let ethers, owner, ana, bruno, token, pool, poolAddr;
  const eth = (n) => ethers.parseEther(String(n));
  const avanzar = async (s) => { await ethers.provider.send("evm_increaseTime", [s]); await ethers.provider.send("evm_mine", []); };

  beforeEach(async () => {
    ({ ethers } = await hre.network.getOrCreate());
    [owner, ana, bruno] = await ethers.getSigners();
    token = await (await ethers.getContractFactory("MockERC20")).deploy();
    pool = await (await ethers.getContractFactory("MicroCreditoColateral")).deploy(await token.getAddress());
    poolAddr = await pool.getAddress();
    await token.transfer(poolAddr, eth(10_000));
  });

  it("TODO 1: no permite pedir un segundo crédito mientras hay uno activo", async () => {
    await pool.connect(ana).depositarColateralYTomarCredito(eth(100), 3600, { value: eth(1) });
    await revierte(pool.connect(bruno).depositarColateralYTomarCredito(eth(100), 3600, { value: eth(1) }), "ya esta activo");
  });
  it("TODO 2: exige colateral mayor a cero", async () => {
    await revierte(pool.connect(ana).depositarColateralYTomarCredito(eth(100), 3600, { value: 0 }), "colateral depositado");
  });
  it("TODO 3: exige monto > 0 y liquidez suficiente", async () => {
    await revierte(pool.connect(ana).depositarColateralYTomarCredito(0, 3600, { value: eth(1) }), "monto de credito");
    await revierte(pool.connect(ana).depositarColateralYTomarCredito(eth(20_000), 3600, { value: eth(1) }), "suficiente liquidez");
  });
  it("TODO 4: exige duración > 0", async () => {
    await revierte(pool.connect(ana).depositarColateralYTomarCredito(eth(100), 0, { value: eth(1) }), "duracion");
  });
  it("TODO 5: entrega los tokens y retiene el ETH como colateral", async () => {
    await pool.connect(ana).depositarColateralYTomarCredito(eth(100), 3600, { value: eth(1) });
    assert.equal(await token.balanceOf(ana.address), eth(100));
    assert.equal(await ethers.provider.getBalance(poolAddr), eth(1));
    assert.equal(await pool.borrower(), ana.address);
  });
  it("TODO 6: no se puede pagar sin préstamo activo", async () => {
    await revierte(pool.connect(ana).pagarPrestamo(), "no esta activo");
  });
  it("TODO 7: solo el prestatario original puede pagar", async () => {
    await pool.connect(ana).depositarColateralYTomarCredito(eth(100), 3600, { value: eth(1) });
    await revierte(pool.connect(bruno).pagarPrestamo(), "prestatario original");
  });
  it("TODO 8: no se puede pagar después del plazo", async () => {
    await pool.connect(ana).depositarColateralYTomarCredito(eth(100), 3600, { value: eth(1) });
    await avanzar(3601);
    await revierte(pool.connect(ana).pagarPrestamo(), "plazo para pagar");
  });
  it("TODO 9: el pago falla sin approve previo", async () => {
    await pool.connect(ana).depositarColateralYTomarCredito(eth(100), 3600, { value: eth(1) });
    await assert.rejects(pool.connect(ana).pagarPrestamo());
  });
  it("TODO 10: al pagar, devuelve el ETH al prestatario y recupera los tokens", async () => {
    await pool.connect(ana).depositarColateralYTomarCredito(eth(100), 3600, { value: eth(1) });
    await token.connect(ana).approve(poolAddr, eth(100));
    await pool.connect(ana).pagarPrestamo();
    assert.equal(await ethers.provider.getBalance(poolAddr), 0n);
    assert.equal(await token.balanceOf(poolAddr), eth(10_000));
    assert.equal(await pool.borrower(), ethers.ZeroAddress);
  });
  it("TODO 11: no se puede liquidar sin préstamo activo", async () => {
    await revierte(pool.liquidarGarantia(), "No hay prestamo activo");
  });
  it("TODO 12: no se puede liquidar antes de que expire el plazo", async () => {
    await pool.connect(ana).depositarColateralYTomarCredito(eth(100), 3600, { value: eth(1) });
    await revierte(pool.liquidarGarantia(), "aun no ha expirado");
  });
  it("TODO 13: tras expirar, el administrador recibe el colateral; otros no pueden liquidar", async () => {
    await pool.connect(ana).depositarColateralYTomarCredito(eth(100), 3600, { value: eth(1) });
    await avanzar(3601);
    await revierte(pool.connect(bruno).liquidarGarantia(), "Solo el administrador");
    const antes = await ethers.provider.getBalance(owner.address);
    const tx = await pool.liquidarGarantia();
    const r = await tx.wait();
    const gas = r.gasUsed * r.gasPrice;
    assert.equal((await ethers.provider.getBalance(owner.address)) - antes + gas, eth(1));
    assert.equal(Number(await pool.estadoPrestamo()), 0);
  });
});
