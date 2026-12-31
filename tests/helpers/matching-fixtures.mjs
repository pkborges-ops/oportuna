// Casos compartilhados: expectativas são calculadas pela referência TS ao gerar SQL.
const basePerfil = { palavrasChave: ['software'], segmento: 'tecnologia', uf: 'SC' };
const baseOportunidade = { titulo: '', objeto: 'software tecnologia', tags: [], modalidade: '', uf: 'SC' };
const caso = (nome, perfil = {}, oportunidade = {}) => ({ nome, perfil: {...basePerfil,...perfil}, oportunidade: {...baseOportunidade,...oportunidade} });
export const casosMatching = [
  caso('software e segmento'),
  caso('somente palavras', {}, {objeto:'software', uf:'SP'}),
  caso('somente segmento', {}, {objeto:'tecnologia', uf:'SP'}),
  caso('somente UF', {}, {objeto:'hospital'}),
  caso('sem keywords', {palavrasChave:[]}),
  caso('sem keywords outra UF', {palavrasChave:[]}, {uf:'SP'}),
  caso('caixa', {palavrasChave:['SOFTWARE'], segmento:'TECNOLOGIA'}),
  caso('acentos', {palavrasChave:['gestão pública'], segmento:'licitações'}, {objeto:'GESTÃO PÚBLICA LICITAÇÕES'}),
  caso('NFD', {palavrasChave:['gestão']}, {objeto:'gesta\u0303o tecnologia'}),
  caso('pontuação', {palavrasChave:['gestão-pública']}, {objeto:'pública / gestão; tecnologia'}),
  caso('espaços', {palavrasChave:['  software\t'], segmento:'\n tecnologia '}),
  caso('NBSP BOM trim', {palavrasChave:['\uFEFFsoftware\u00a0'], uf:'\t sc\n'}),
  caso('frase separada', {palavrasChave:['gestão pública']}, {objeto:'gestão de compras da administração pública tecnologia'}),
  caso('frase incompleta', {palavrasChave:['gestão pública']}, {objeto:'gestão tecnologia'}),
  caso('palavra inteira', {palavrasChave:['obra']}, {objeto:'manobra tecnologia'}),
  caso('duplicadas', {palavrasChave:['Software', 'software', ' SOFTWARE ']}),
  caso('stopwords', {palavrasChave:['de','a','software de'], segmento:'da tecnologia para'}),
  caso('todas stopwords', {palavrasChave:['de','para','com']}),
  caso('stopwords mesmas palavras normalizadas diferentes', {palavrasChave:['software','software de']}),
  caso('segmento parcial', {segmento:'tecnologia hospitalar'}),
  caso('segmento repetido', {segmento:'tecnologia tecnologia'}),
  caso('UF diferente', {}, {uf:'SP'}),
  caso('UF vazia', {uf:''}, {uf:''}),
  caso('UF caixa e trim', {uf:'sc'}, {uf:' sc '}),
  caso('arredondamento meio', {segmento:'tecnologia hospitalar'}, {uf:'SP'}),
  caso('sem termos úteis', {palavrasChave:[], segmento:'de para'}, {uf:'SP'}),
  caso('metadados sem evidência', {palavrasChave:['obra elétrica'], segmento:''}, {objeto:'',tags:['obra'],modalidade:'elétrica'}),
  caso('ligatura não expandida', {palavrasChave:['æther'], segmento:''}, {objeto:'aether',uf:'SP'}),
  caso('sigma final', {palavrasChave:['ΟΣ'],segmento:''}, {objeto:'ος',uf:'SP'}),
  caso('sigma não final', {palavrasChave:['ΟΣΑ'],segmento:''}, {objeto:'οσα',uf:'SP'}),
  caso('Unicode letras e números', {palavrasChave:['東京 １２'],segmento:''}, {objeto:'１２ 東京',uf:'SP'}),
  caso('status aberta', {}, {status:'aberta'}),
  caso('status encerrada', {}, {status:'encerrada'}),
];

for (const [nome, palavrasChave, objeto] of [
  ['frase repetida', ['universidade corporativa'], 'universidade e escola universidade corporativa'],
  ['plural', ['universidade corporativa'], 'universidades corporativas'],
  ['sinônimos', ['LMS','sistema de gestão de aprendizagem'], 'ambiente virtual de aprendizagem'],
  ['negativa', ['cursos','-empilhadeira'], 'curso de empilhadeiras'],
  ['conflito', ['curso','-curso'], 'cursos'],
  ['genérico', ['treinamentos'], 'treinamento de brigada'],
  ['complementar', ['LMS','EAD'], 'ensino a distância LMS tecnologia'],
  ['separadas', ['gestão de pessoas'], 'pessoas com experiência em gestão'],
]) casosMatching.push(caso(nome,{palavrasChave},{objeto}));
// 15 + 20 não alcança 39. Para a fronteira inferior, usar termos dispersos
// para 40 e o maior score genérico para o lado baixo.
for (const [score, palavrasChave, n] of [
  [35,['curso'],20], [40,['alpha beta'],0], [69,['alpha'],14],
  [70,['alpha'],15], [98,['alpha gamma','beta'],18],
]) {
  const termos = Array.from({length:20},(_,i)=>'termo'+i);
  casosMatching.push(caso('fronteira '+score,{palavrasChave,segmento:termos.join(' ')},
    {objeto:'curso alpha gamma beta '+termos.slice(0,n).join(' ')}));
}
const perfilPessoas = {palavrasChave:['gestão de pessoas'],segmento:'gestão de pessoas'};
for (const [nome, objeto] of [
  ['Olinda 008/2026', 'Formação de Registro de Preços para eventual aquisição de material de expediente visando atender as necessidades da Secretaria de Gestão de Pessoas e Administração e demais secretarias relacionadas no item 3.3 do Edital, conforme condições, quantidades e exigências estabelecidas no Edital e seus anexos.'],
  ['beneficiária secretaria', 'Aquisição de papel para a Secretaria de Gestão de Pessoas'],
  ['beneficiária diretoria', 'Aquisição de papel em atendimento às demandas da Diretoria de Gestão de Pessoas'],
  ['beneficiária destinado', 'Aquisição de papel destinado à Secretaria de Gestão de Pessoas'],
  ['beneficiário departamento', 'Aquisição de papel para atender às necessidades do Departamento de Gestão de Pessoas'],
  ['serviço real', 'Contratação de consultoria em gestão de pessoas para a Secretaria de Administração'],
  ['serviço real após ponto', 'Aquisição de papel para a Secretaria de Administração. Contratação de consultoria em gestão de pessoas'],
  ['serviço real após ponto e vírgula', 'Aquisição de papel para a Secretaria de Administração; contratação de consultoria em gestão de pessoas'],
  ['serviço real para servidores', 'Capacitação em gestão de pessoas para servidores'],
]) casosMatching.push(caso(nome,perfilPessoas,{objeto,uf:'PE'}));
casosMatching.push(caso('negativa só no beneficiário',{palavrasChave:['papel','-gestão de pessoas'],segmento:''},
  {objeto:'Aquisição de papel para a Secretaria de Gestão de Pessoas'}));
export const textosNormalizacao = ['GESTÃO pública', 'gesta\u0303o', ' æ Æ ß ø Œ ', 'ΟΣ ΟΣΑ ΑΣ’', 'İ İstanbul',
  '東京 １２ ٣', '𐐀𐐁 𝟠', 'emoji 🧑‍💻 software', '\uFEFFfoo\u00a0bar', 'á\u1ab0', 'um-dois/três', 'ação\n pública', 'ʰΣ', 'AʰΣ', 'AΣʰ', 'AΣʰA'];
