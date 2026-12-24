/**
 * Hai nhánh đấu trái, phải kiểu lên cây; trận chung kết đứng giữa do nơi gọi tự vẽ.
 * @param {{name:string, ms:object[], cls:string}[]} rounds từ vòng đầu tới bán kết  @param {(m:object, round:number)=>string} cell một trận
 * @returns {string[]} html nhánh trái, nhánh phải
 */
export const sides = (rounds, cell) => [0, 1].map((r) => {
  const cols = rounds.map(({ name, ms, cls }, i) => { const h = ms.length / 2; return `<div class="col ${i ? '' : 'first'} ${cls}"><h4>${name}</h4>${ms.slice(r ? h : 0, r ? h * 2 : h).map((m) => cell(m, i)).join('')}</div>`; });
  return `<div class="side ${r ? 'r' : 'l'}">${(r ? cols.reverse() : cols).join('')}</div>`;
});
