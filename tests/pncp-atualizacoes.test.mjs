import {gravarPaginaPncp} from '@/services/gravar-pagina-pncp';
import assert from 'node:assert/strict';
import test from 'node:test';
test('PNCP: revogação, anulação, suspensão e reabertura com prazo de Brasília', async () => {
let row;
const db={from:()=>({upsert:([r])=>({abortSignal:()=>{row=r;return {error:null}}})})};
const base={modalidadeId:6,numeroControlePNCP:'teste',dataPublicacaoPncp:'2026-12-14',dataEncerramentoProposta:'2099-01-01T10:00:00',objetoCompra:'Retificado'};
for(const [id,status] of [[2,'encerrada'],[3,'encerrada'],[4,'em_analise'],[1,'aberta']]){
 await gravarPaginaPncp(db,[{...base,situacaoCompraId:id}],6);
 assert.equal(row.status,status);
 assert.equal(row.objeto,'Retificado');
 assert.equal(row.participacao_prazo_limite,'2099-01-01T10:00:00-03:00');
}
});
