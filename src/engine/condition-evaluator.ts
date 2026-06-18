import { ConditionNode, Operator } from './types';

/**
 * 条件表达式树求值器
 * 支持短路计算、递归求值
 */
export function evaluateCondition(
  node: ConditionNode,
  formValues: Record<string, unknown>
): boolean {
  switch (node.type) {
    case 'and':
      return evaluateAnd(node.children, formValues);
    case 'or':
      return evaluateOr(node.children, formValues);
    case 'not':
      return !evaluateCondition(node.child, formValues);
    case 'compare':
      return evaluateCompare(node.field, node.operator, node.value, formValues);
    case 'expression':
      return evaluateExpression(node.expr, formValues);
    default:
      console.warn('[ConditionEvaluator] Unknown condition type:', node);
      return false;
  }
}

/**
 * AND 逻辑：短路计算，遇到 false 立即返回
 */
function evaluateAnd(
  children: ConditionNode[],
  formValues: Record<string, unknown>
): boolean {
  for (const child of children) {
    if (!evaluateCondition(child, formValues)) {
      return false;
    }
  }
  return true;
}

/**
 * OR 逻辑：短路计算，遇到 true 立即返回
 */
function evaluateOr(
  children: ConditionNode[],
  formValues: Record<string, unknown>
): boolean {
  for (const child of children) {
    if (evaluateCondition(child, formValues)) {
      return true;
    }
  }
  return false;
}

/**
 * 比较操作求值
 */
function evaluateCompare(
  field: string,
  operator: Operator,
  value: unknown,
  formValues: Record<string, unknown>
): boolean {
  const fieldValue = getNestedValue(formValues, field);

  switch (operator) {
    case 'equals':
      return fieldValue === value;

    case 'notEquals':
      return fieldValue !== value;

    case 'gt':
      return Number(fieldValue) > Number(value);

    case 'gte':
      return Number(fieldValue) >= Number(value);

    case 'lt':
      return Number(fieldValue) < Number(value);

    case 'lte':
      return Number(fieldValue) <= Number(value);

    case 'includes':
      if (typeof fieldValue === 'string') {
        return fieldValue.includes(String(value));
      }
      if (Array.isArray(fieldValue)) {
        return fieldValue.includes(value);
      }
      return false;

    case 'notIncludes':
      if (typeof fieldValue === 'string') {
        return !fieldValue.includes(String(value));
      }
      if (Array.isArray(fieldValue)) {
        return !fieldValue.includes(value);
      }
      return true;

    case 'in':
      if (Array.isArray(value)) {
        return value.includes(fieldValue);
      }
      return false;

    case 'notIn':
      if (Array.isArray(value)) {
        return !value.includes(fieldValue);
      }
      return true;

    case 'isNull':
      return fieldValue === null || fieldValue === undefined || fieldValue === '';

    case 'notNull':
      return fieldValue !== null && fieldValue !== undefined && fieldValue !== '';

    case 'matches':
      try {
        const regex = new RegExp(String(value));
        return regex.test(String(fieldValue));
      } catch {
        return false;
      }

    default:
      console.warn('[ConditionEvaluator] Unknown operator:', operator);
      return false;
  }
}

// ==================== 安全表达式求值器 ====================

/** 安全表达式求值 - 替代 new Function，基于白名单的简易解析器 */
function evaluateExpression(
  expr: string,
  formValues: Record<string, unknown>
): boolean {
  try {
    // 预处理：将 $fieldId 或 ${fieldId} 替换为实际值
    const resolvedExpr = resolveFieldReferences(expr, formValues);

    // 使用安全解析器求值（而非 new Function）
    return safeEval(resolvedExpr);
  } catch (error) {
    console.warn('[ConditionEvaluator] Expression evaluation failed:', expr, error);
    return false;
  }
}

/**
 * 解析字段引用
 * 支持 $fieldName 和 ${field.subfield} 两种语法
 */
function resolveFieldReferences(
  expr: string,
  formValues: Record<string, unknown>
): string {
  // ${field.path} 格式
  let resolved = expr.replace(/\$\{([^}]+)\}/g, (_match, fieldPath) => {
    const value = getNestedValue(formValues, fieldPath.trim());
    return toSafeLiteral(value);
  });

  // $field 格式（不跟 . 的简单字段名）
  resolved = resolved.replace(/\$([a-zA-Z_]\w*)/g, (_match, fieldName) => {
    // 避免重复替换已处理的 ${...} 内容
    if (resolved.includes(`\${${fieldName}`)) return _match;
    const value = formValues[fieldName];
    return toSafeLiteral(value);
  });

  return resolved;
}

/**
 * 将值转换为安全的字面量字符串
 */
function toSafeLiteral(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return JSON.stringify(value);
  return 'null';
}

/**
 * 安全表达式求值器
 * 不使用 new Function / eval，通过白名单 token 逐个解析
 * 支持：数字、字符串、布尔、null、比较运算、逻辑运算、括号
 */
function safeEval(expr: string): boolean {
  const tokens = tokenize(expr);
  const parser = new SafeExpressionParser(tokens);
  return parser.parseExpression();
}

/** Token 类型 */
type TokenType =
  | 'NUMBER' | 'STRING' | 'BOOLEAN' | 'NULL'
  | 'AND' | 'OR' | 'NOT'
  | 'EQ' | 'NEQ' | 'GT' | 'GTE' | 'LT' | 'LTE'
  | 'PLUS' | 'MINUS' | 'MUL' | 'DIV'
  | 'LPAREN' | 'RPAREN'
  | 'EOF';

interface Token {
  type: TokenType;
  value?: string | number | boolean;
}

/** 词法分析 */
function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  const isWhitespace = (ch: string) => /\s/.test(ch);

  while (i < expr.length) {
    const ch = expr[i];

    // 跳过空白
    if (isWhitespace(ch)) { i++; continue; }

    // 数字
    if (/\d/.test(ch) || (ch === '-' && /\d/.test(expr[i + 1]))) {
      let num = '';
      if (ch === '-') { num += ch; i++; }
      while (i < expr.length && /[\d.]/.test(expr[i])) { num += expr[i]; i++; }
      tokens.push({ type: 'NUMBER', value: parseFloat(num) });
      continue;
    }

    // 字符串
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let str = '';
      i++; // skip opening quote
      while (i < expr.length && expr[i] !== quote) {
        if (expr[i] === '\\' && i + 1 < expr.length) { i++; str += expr[i]; }
        else { str += expr[i]; }
        i++;
      }
      i++; // skip closing quote
      tokens.push({ type: 'STRING', value: str });
      continue;
    }

    // 布尔 / null
    if (expr.slice(i, i + 4) === 'true') {
      tokens.push({ type: 'BOOLEAN', value: true }); i += 4; continue;
    }
    if (expr.slice(i, i + 5) === 'false') {
      tokens.push({ type: 'BOOLEAN', value: false }); i += 5; continue;
    }
    if (expr.slice(i, i + 4) === 'null') {
      tokens.push({ type: 'NULL' }); i += 4; continue;
    }

    // 逻辑运算符
    if (expr.slice(i, i + 2) === '&&') { tokens.push({ type: 'AND' }); i += 2; continue; }
    if (expr.slice(i, i + 2) === '||') { tokens.push({ type: 'OR' }); i += 2; continue; }
    if (ch === '!') { tokens.push({ type: 'NOT' }); i++; continue; }

    // 比较运算符 - 先匹配 3 字符的，再匹配 2 字符的
    if (expr.slice(i, i + 3) === '===') { tokens.push({ type: 'EQ' }); i += 3; continue; }
    if (expr.slice(i, i + 3) === '!==') { tokens.push({ type: 'NEQ' }); i += 3; continue; }
    if (expr.slice(i, i + 2) === '==') { tokens.push({ type: 'EQ' }); i += 2; continue; }
    if (expr.slice(i, i + 2) === '!=') { tokens.push({ type: 'NEQ' }); i += 2; continue; }
    if (expr.slice(i, i + 2) === '>=') { tokens.push({ type: 'GTE' }); i += 2; continue; }
    if (expr.slice(i, i + 2) === '<=') { tokens.push({ type: 'LTE' }); i += 2; continue; }
    if (ch === '>') { tokens.push({ type: 'GT' }); i++; continue; }
    if (ch === '<') { tokens.push({ type: 'LT' }); i++; continue; }

    // 算术运算符
    if (ch === '+') { tokens.push({ type: 'PLUS' }); i++; continue; }
    if (ch === '-') {
      // 区分负数和减法：如果前一个 token 是数字/字符串/布尔/null/右括号，则是减法
      const prev = tokens.length > 0 ? tokens[tokens.length - 1] : null;
      if (prev && (prev.type === 'NUMBER' || prev.type === 'STRING' || prev.type === 'BOOLEAN' || prev.type === 'NULL' || prev.type === 'RPAREN')) {
        tokens.push({ type: 'MINUS' }); i++; continue;
      }
      // 否则视为负数前缀，在数字解析中处理
    }
    if (ch === '*') { tokens.push({ type: 'MUL' }); i++; continue; }
    if (ch === '/') { tokens.push({ type: 'DIV' }); i++; continue; }

    // 括号
    if (ch === '(') { tokens.push({ type: 'LPAREN' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'RPAREN' }); i++; continue; }

    // 未知 token - 安全拒绝
    throw new Error(`Unexpected character '${ch}' at position ${i} in expression: ${expr}`);
  }

  tokens.push({ type: 'EOF' });
  return tokens;
}

/**
 * 递归下降解析器
 * 语法：
 *   Expression  -> OrExpr
 *   OrExpr      -> AndExpr ('||' AndExpr)*
 *   AndExpr     -> CompareExpr ('&&' CompareExpr)*
 *   CompareExpr -> AddExpr (('==='|'!=='|'>'|'>='|'<'|'<=') AddExpr)?
 *   AddExpr     -> MulExpr (('+'|'-') MulExpr)*
 *   MulExpr     -> Primary (('*'|'/') Primary)*
 *   Primary     -> '!' Primary | '(' Expression ')' | Literal
 *   Literal     -> NUMBER | STRING | BOOLEAN | NULL
 */
class SafeExpressionParser {
  private pos = 0;

  constructor(private tokens: Token[]) {}

  parseExpression(): boolean {
    const result = this.parseOr();
    if (this.current().type !== 'EOF') {
      throw new Error('Unexpected token after expression');
    }
    return Boolean(result);
  }

  private parseOr(): unknown {
    let left = this.parseAnd();
    while (this.current().type === 'OR') {
      this.advance();
      const right = this.parseAnd();
      left = left || right;
    }
    return left;
  }

  private parseAnd(): unknown {
    let left = this.parseCompare();
    while (this.current().type === 'AND') {
      this.advance();
      const right = this.parseCompare();
      left = left && right;
    }
    return left;
  }

  private parseCompare(): unknown {
    const left = this.parseAdd();
    const op = this.current().type;

    if (op === 'EQ' || op === 'NEQ' || op === 'GT' || op === 'GTE' || op === 'LT' || op === 'LTE') {
      this.advance();
      const right = this.parseAdd();
      return this.applyCompare(op, left, right);
    }

    return left;
  }

  /**
   * 加减法表达式（左结合）
   * AddExpr -> MulExpr (('+'|'-') MulExpr)*
   */
  private parseAdd(): unknown {
    let left = this.parseMul();
    while (this.current().type === 'PLUS' || this.current().type === 'MINUS') {
      const op = this.current().type;
      this.advance();
      const right = this.parseMul();
      const leftNum = Number(left);
      const rightNum = Number(right);
      if (op === 'PLUS') {
        // 字符串拼接或数字加法
        if (typeof left === 'string' || typeof right === 'string') {
          left = String(left) + String(right);
        } else {
          left = leftNum + rightNum;
        }
      } else {
        left = leftNum - rightNum;
      }
    }
    return left;
  }

  /**
   * 乘除法表达式（左结合）
   * MulExpr -> Primary (('*'|'/') Primary)*
   */
  private parseMul(): unknown {
    let left = this.parsePrimary();
    while (this.current().type === 'MUL' || this.current().type === 'DIV') {
      const op = this.current().type;
      this.advance();
      const right = this.parsePrimary();
      const leftNum = Number(left);
      const rightNum = Number(right);
      if (op === 'MUL') {
        left = leftNum * rightNum;
      } else {
        if (rightNum === 0) {
          throw new Error('Division by zero in expression');
        }
        left = leftNum / rightNum;
      }
    }
    return left;
  }

  private parsePrimary(): unknown {
    const token = this.current();

    // 逻辑非
    if (token.type === 'NOT') {
      this.advance();
      return !this.parsePrimary();
    }

    // 括号
    if (token.type === 'LPAREN') {
      this.advance();
      const result = this.parseOr();
      if (this.current().type !== 'RPAREN') {
        throw new Error('Expected closing parenthesis');
      }
      this.advance();
      return result;
    }

    // 字面量
    if (token.type === 'NUMBER' || token.type === 'STRING' || token.type === 'BOOLEAN') {
      this.advance();
      return token.value;
    }

    if (token.type === 'NULL') {
      this.advance();
      return null;
    }

    throw new Error(`Unexpected token: ${token.type}`);
  }

  private applyCompare(op: TokenType, left: unknown, right: unknown): boolean {
    switch (op) {
      case 'EQ': return left === right;
      case 'NEQ': return left !== right;
      case 'GT': return Number(left) > Number(right);
      case 'GTE': return Number(left) >= Number(right);
      case 'LT': return Number(left) < Number(right);
      case 'LTE': return Number(left) <= Number(right);
      default: return false;
    }
  }

  private current(): Token {
    return this.tokens[this.pos];
  }

  private advance(): Token {
    return this.tokens[this.pos++];
  }
}

/**
 * 获取嵌套路径的值
 * 支持 "a.b.c" 和 "arr[0].field" 格式
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const segments = path.replace(/\[(\d+)\]/g, '.$1').split('.');
  let current: unknown = obj;

  for (const segment of segments) {
    if (current === null || current === undefined) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }

  return current;
}
