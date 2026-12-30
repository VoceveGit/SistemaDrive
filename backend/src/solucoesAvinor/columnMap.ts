// backend/src/solucoesAvinor/columnMap.ts
// Mapeamento por nome estilo pandas (dedup + aliases Excel → MySQL).

import { sanitizeExcelText } from "../services/sheetParseService.js";
import type { MysqlColMeta } from "./conversoes.js";

/** Chave estável pra casar planilha × MySQL (ignora _x000d_, acento, pontuação, case). */
export function headerMatchKey(name: string): string {
  return sanitizeExcelText(name)
    .replace(/_x000[dDaA]_/gi, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9%]+/g, "");
}

/**
 * Deduplica cabeçalhos como o pandas: Nome, Nome, Nome → Nome, Nome.1, Nome.2
 */
export function dedupeHeadersPandasStyle(headers: string[]): string[] {
  const seen = new Map<string, number>();
  return headers.map((raw) => {
    const base = sanitizeExcelText(raw) || "Unnamed";
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}.${n}`;
  });
}

export function findColumnIndex(headers: string[], ...candidates: string[]): number {
  const keys = candidates.map(headerMatchKey);
  for (let i = 0; i < headers.length; i++) {
    const k = headerMatchKey(headers[i] ?? "");
    if (keys.includes(k)) return i;
  }
  return -1;
}

/**
 * Sinônimos planilha → coluna MySQL (faturamento_avinor em snake_case).
 * Igual ao espírito do upload_avinor: casar por nome, não por posição.
 */
const FATURAMENTO_ALIASES: Record<string, string[]> = {
  vendedor: ["Vendedor"],
  nome: ["Nome"],
  data: ["Data"],
  mes: ["Mês", "Mes"],
  meio_venda: ["Meio Venda", "Meio_Venda", "Meio de Venda"],
  devolucao: ["Devolução", "Devolucao"],
  uni: ["Uni", "Unidade"],
  serie: ["Série", "Serie"],
  numero: ["Número", "Numero", "Nro", "Nº"],
  pedido: ["Pedido"],
  romaneio: ["Romaneio"],
  frete: ["Frete"],
  cliente: ["Cliente"],
  rede: ["Rede"],
  razao_social: ["Razão Social", "Razao Social"],
  tipo_de_cliente: ["Tipo de Cliente", "Tipo Cliente", "Tp.Cliente", "Tp Cliente"],
  nome_fantasia: ["Nome Fantasia"],
  rota_cliente: ["Rota Cliente", "Rota Cad. Cliente", "Rota Cad Cliente"],
  rota_pedido: ["Rota Pedido", "Rota Grav. Pedido", "Rota Grav Pedido"],
  cidade: ["Cidade"],
  uf: ["UF"],
  ramo_ativ: ["Ramo Ativ", "Ramo Atividade", "Ramo_Ativ", "Ramo Ativ."],
  produto: ["Produto"],
  descricao: ["Descrição", "Descricao"],
  um: ["UM"],
  familia: ["Família", "Familia"],
  cfop: ["CFOP"],
  descricao_1: ["Descrição.1", "Descricao.1", "Descrição 1", "Descricao CFOP"],
  volumes: ["Volumes", "Volume"],
  peso: ["Peso"],
  lista: ["Lista"],
  ocorr: ["Ocorr", "Ocorrência", "Ocorrencia", "Ocorr."],
  pre_base: [
    "Pre Base",
    "Pré Base",
    "Preço Base",
    "Preco Base",
    "Pre_Base",
    "Pré-Base",
    "Pre. Base",
    "P. Base",
    "Vl Base",
    "Valor Base",
  ],
  preco_praticado: ["Preço Praticado", "Preco Praticado", "Preço Pratic.", "Preco Pratic"],
  valor_produto: ["Valor Produto", "Valor do Produto"],
  desconto_comercial: [
    "Desconto Comercial",
    "%Desc Comercial",
    "%Desconto Comercial",
    "Desc Comercial",
  ],
  valor_total_faturado: [
    "Valor Total Faturado",
    "Valor Total",
    "Valor_Total_Faturado",
  ],
  desc_finan: [
    "Desc Finan",
    "Desc. Finan",
    "Desc_Finan",
    "Desconto Financeiro",
    "%Desc Finan",
    "%Desconto Financeiro",
    "% Desc Finan",
    "Desc.Finan",
    "Desc Finan.",
    "%Desc.Finan",
    "%Desc. Finan",
  ],
  nota_refaturada: ["Nota Refaturada", "Nota_Refaturada"],
  romaneio_refaturada: ["Romaneio Refaturada", "Romaneio_Refaturada"],
  nota_devolucao: ["Nota Devolução", "Nota Devolucao", "Nota_Devolucao"],
  cliente_original: ["Cliente Original", "Cliente_Original"],
  cond_pag_cliente: [
    "Cond Pag Cliente",
    "Cond. Pag. Cliente",
    "Cond Pagto Cliente",
    "Cond. Pagto Cliente",
    "Cond_Pag_Cliente",
  ],
  cond_pag_nota: [
    "Cond Pag Nota",
    "Cond. Pag. Nota",
    "Cond Pagto Nota",
    "Cond. Pagto Nota",
    "Cond_Pag_Nota",
  ],
};

/**
 * Colunas opcionais do Faturamento: podem faltar na planilha (formato antigo)
 * e/ou no MySQL. Ausentes → NULL, sem aviso e sem bloquear o import.
 */
export const FATURAMENTO_OPTIONAL_COLUMNS: Record<string, string[]> = {
  nf_origem: ["NF Origem", "NF_Origem", "Nota Origem", "Nota Fiscal Origem"],
  emissao_nf_origem: [
    "Emissão NF Origem",
    "Emissao NF Origem",
    "Emissao_NF_Origem",
    "Data Emissão NF Origem",
    "Dt. Emissão NF Origem",
  ],
};

/** Nome canônico da coluna opcional de Faturamento, ou null se for coluna base. */
export function faturamentoOptionalColumn(dbName: string): string | null {
  const key = headerMatchKey(dbName);
  for (const name of Object.keys(FATURAMENTO_OPTIONAL_COLUMNS)) {
    if (headerMatchKey(name) === key) return name;
  }
  return null;
}

/** Índice da coluna opcional na planilha (-1 se não veio). Só casamento exato. */
export function findFaturamentoOptionalIndex(headers: string[], name: string): number {
  return findColumnIndex(headers, name, ...(FATURAMENTO_OPTIONAL_COLUMNS[name] ?? []));
}

/** Estoque Avinor: planilha tem menos cols que o MySQL — resto fica vazio/NULL. */
const ESTOQUE_ALIASES: Record<string, string[]> = {
  codigo: ["Código", "Codigo", "Cód", "Cod"],
  descricao_produto: [
    "Descrição Produto",
    "Descricao Produto",
    "Descrição do Produto",
    "Descricao do Produto",
    "Descrição",
    "Descricao",
  ],
  ultima_saida: [
    "Ultima saida",
    "Última saída",
    "Ultima Saida",
    "Última Saida",
    "Ultima Saída",
  ],
  peso_unit: ["Peso Unit.", "Peso Unit", "Peso Unitário", "Peso Unitario", "Peso"],
  saldo_atual: ["Saldo Atual", "Saldo atual", "Saldo"],
  saldo_anterior: ["Saldo Anterior", "Saldo ant.", "Saldo Ant"],
  producao: ["Produção", "Producao"],
  entradas: ["Entradas", "Entrada"],
  saidas: ["Saídas", "Saidas", "Saída", "Saida"],
  volumes: ["Volumes", "Volume"],
  estoque_tuneis: [
    "Estoque + Túneis",
    "Estoque + Tuneis",
    "Estoque Tuneis",
    "Estoque Túneis",
    "Estoque tuneis",
  ],
  volumes_estoque_tuneis: [
    "Volumes Estoque + Túneis",
    "Volumes Estoque + Tuneis",
    "Volumes Estoque Tuneis",
    "Volumes Estoque Túneis",
    "Vol. Estoque Tuneis",
  ],
};

/** Coluna Código no cabeçalho Estoque (mesma lógica do mapeamento MySQL). */
export function findEstoqueCodigoColumn(headers: string[]): number {
  const deduped = dedupeHeadersPandasStyle(headers);
  const idx = findColumnIndex(
    deduped,
    "codigo",
    ...ESTOQUE_ALIASES.codigo,
    "Cod. Produto",
    "Cod Produto",
    "Cod.Produto",
    "Cód.Produto",
    "Cod Item",
    "Cod. Item",
    "Item",
  );
  if (idx >= 0) return idx;

  for (let i = 0; i < deduped.length; i++) {
    const k = headerMatchKey(deduped[i] ?? "");
    if (!k) continue;
    if (k === "codigo" || k === "cod") return i;
    if (k.startsWith("cod") && k.length <= 14 && !k.startsWith("cond")) return i;
  }
  return -1;
}

/** Pedidos: MySQL tem Quant._x000D_\\nPedida — planilha vem "Quant. Pedida" etc. */
const PEDIDOS_ALIASES: Record<string, string[]> = {
  Emp: ["Emp"],
  Uni: ["Uni"],
  "Dt.Entrega": [
    "Dt.Entrega",
    "Dt Entrega",
    "Data Entrega",
    "Dt.Emissão",
    "Dt.Emissao",
    "Dt Emissão",
    "Dt Emissao",
  ],
  Pedido: ["Pedido"],
  Status: ["Status"],
  "Cond. Pagto": ["Cond. Pagto", "Cond Pagto", "Cond. Pagamento"],
  Cliente: ["Cliente"],
  "Razão Social": ["Razão Social", "Razao Social"],
  "Vend.Padrão": ["Vend.Padrão", "Vend.Padrao", "Vend Padrão"],
  Vendedor: ["Vendedor"],
  UM: ["UM"],
  Produto: ["Produto"],
  Descrição: ["Descrição", "Descricao"],
  "Quant._x000D_\nPedida": ["Quant. Pedida", "Quant Pedida", "Quant.Pedida"],
  "Quant._x000D_\nAtendida": ["Quant. Atendida", "Quant Atendida", "Quant.Atendida"],
  "Peso_x000D_\nPedido": ["Peso Pedido", "Peso.Pedido"],
  "Peso_x000D_\nAtendido": ["Peso Atendido", "Peso.Atendido"],
  "Preço_x000D_\nUnitário": ["Preço Unitário", "Preco Unitario", "Preço Unitario"],
  "Preço_x000D_\nBase": ["Preço Base", "Preco Base"],
  "Preço_x000D_\nMedio": ["Preço Medio", "Preco Medio", "Preço Médio"],
  "Valor_x000D_\nST": ["Valor ST", "Valor.ST"],
  "Valor_x000D_\nPrevisto": ["Valor Previsto", "Valor.Previsto"],
  "%Desc.Comer.": ["%Desc.Comer.", "%Desc Comer", "%Desconto Comercial"],
};

function aliasesForDbColumn(dbName: string): string[] {
  if (ESTOQUE_ALIASES[dbName]) return ESTOQUE_ALIASES[dbName];
  if (FATURAMENTO_ALIASES[dbName]) return FATURAMENTO_ALIASES[dbName];
  if (PEDIDOS_ALIASES[dbName]) return PEDIDOS_ALIASES[dbName];
  // Pedidos: nome no MySQL pode ter _x000D_ com variações
  const compact = headerMatchKey(dbName);
  for (const [k, aliases] of Object.entries(PEDIDOS_ALIASES)) {
    if (headerMatchKey(k) === compact) return aliases;
  }
  return [];
}

function resolveSheetIndex(
  dbColName: string,
  sheetByKey: Map<string, number>,
): number {
  const primary = headerMatchKey(dbColName);
  if (primary && sheetByKey.has(primary)) return sheetByKey.get(primary)!;

  for (const alias of aliasesForDbColumn(dbColName)) {
    const k = headerMatchKey(alias);
    if (k && sheetByKey.has(k)) return sheetByKey.get(k)!;
  }

  // Match frouxo: só se a chave for bem parecida (evita Dt.Entrega → coluna vazia errada)
  if (primary.length >= 5) {
    let bestIdx = -1;
    let bestScore = 0;
    for (const [sheetKey, idx] of sheetByKey) {
      if (sheetKey === primary) return idx;
      if (sheetKey.includes(primary) || primary.includes(sheetKey)) {
        const score = Math.min(sheetKey.length, primary.length);
        // Exige que a menor chave cubra ≥70% da maior (não casa "data" com "dtentrega")
        const longer = Math.max(sheetKey.length, primary.length);
        if (score >= 5 && score / longer >= 0.7 && score > bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      }
    }
    if (bestIdx >= 0) return bestIdx;
  }

  return -1;
}

/**
 * Reordena linhas da planilha para a ordem das colunas do MySQL, casando por nome
 * (+ aliases), como o to_sql do pandas no sistema antigo.
 */
export function mapRowsToDbColumnOrder(params: {
  sheetHeaders: string[];
  sheetRows: string[][];
  dbColumns: MysqlColMeta[];
  /** Faturamento: colunas opcionais ausentes viram vazio sem entrar em missingColumns. */
  allowOptionalFaturamento?: boolean;
}): { headers: string[]; rows: string[][]; missingColumns: string[] } {
  const { sheetHeaders, sheetRows, dbColumns, allowOptionalFaturamento } = params;
  const deduped = dedupeHeadersPandasStyle(sheetHeaders);

  const sheetByKey = new Map<string, number>();
  for (let i = 0; i < deduped.length; i++) {
    const key = headerMatchKey(deduped[i] ?? "");
    if (key && !sheetByKey.has(key)) sheetByKey.set(key, i);
  }

  // Colunas do MySQL sem par na planilha → string vazia (não bloqueia o import).
  const missing: string[] = [];
  const indices = dbColumns.map((col) => {
    const optional = allowOptionalFaturamento ? faturamentoOptionalColumn(col.name) : null;
    if (optional) return findFaturamentoOptionalIndex(deduped, optional);

    const idx = resolveSheetIndex(col.name, sheetByKey);
    if (idx < 0) {
      missing.push(col.name);
      return -1;
    }
    return idx;
  });

  if (missing.length > 0) {
    console.warn(
      `[columnMap] ${missing.length} col(s) MySQL sem par na planilha → vazias: ${missing.join(", ")}`,
    );
  }

  const rows = sheetRows.map((row) =>
    indices.map((i) => (i < 0 ? "" : String(row[i] ?? "").trim())),
  );

  return {
    headers: dbColumns.map((c) => c.name),
    rows,
    missingColumns: missing,
  };
}

/** Fill-down em todas as colunas (equivalente a pandas .ffill()). */
export function ffillAllColumns(rows: string[][]): string[][] {
  if (rows.length === 0) return rows;
  const colCount = Math.max(...rows.map((r) => r.length));
  const last: string[] = Array(colCount).fill("");
  return rows.map((row) => {
    const out: string[] = [];
    for (let i = 0; i < colCount; i++) {
      const v = String(row[i] ?? "").trim();
      if (v !== "") {
        last[i] = v;
        out.push(v);
      } else {
        out.push(last[i] ?? "");
      }
    }
    return out;
  });
}
