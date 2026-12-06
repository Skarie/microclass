/**
 * 函数表达式解析器：自写递归下降，**不碰 eval / new Function**。
 *
 * 语法：expression → term (('+'|'-') term)*；term → unary (('*'|'/') unary)*；
 * unary → ('+'|'-') unary | power；power → primary ('^' unary)?（右结合）；
 * primary → 数字 / x / a b c / pi e / 函数(表达式) / (表达式)。
 *
 * 安全边界：标识符只认白名单（变量、参数、常量、13 个函数），其余直接报错，
 * 因此构造不出属性访问；长度 ≤240、嵌套 ≤32 防爆栈；求值只产生 number，
 * NaN / Infinity 原样返回，由采样层决定断线位置。
 */

/** 支持的函数名（log 为常用对数，ln 为自然对数） */
export const MATH_FUNCTIONS = [
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sqrt',
  'abs',
  'ln',
  'log',
  'exp',
  'floor',
  'ceil',
] as const;

export type MathFunctionName = (typeof MATH_FUNCTIONS)[number];
export type MathVariable = 'x' | 'a' | 'b' | 'c';

/** AST 节点：只读数据，渲染层可缓存 */
export type ExprNode =
  | { type: 'number'; value: number }
  | { type: 'variable'; name: MathVariable }
  | { type: 'unary'; op: '+' | '-'; arg: ExprNode }
  | { type: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: ExprNode; right: ExprNode }
  | { type: 'call'; name: MathFunctionName; arg: ExprNode };

/** 求值作用域：x 必填，a/b/c 缺省 1 */
export interface MathScope {
  x: number;
  a?: number;
  b?: number;
  c?: number;
}

export const EXPRESSION_MAX_LENGTH = 240;
export const EXPRESSION_MAX_DEPTH = 32;

/** 带位置的解析错误：面板据此给出「第 N 个字符」的行内提示 */
export class MathExpressionError extends Error {
  readonly position: number;

  constructor(message: string, position: number) {
    super(message);
    this.name = 'MathExpressionError';
    this.position = position;
  }
}

interface Token {
  type: 'number' | 'identifier' | 'operator' | 'lparen' | 'rparen' | 'eof';
  text: string;
  value?: number;
  position: number;
}

const OPERATORS = new Set(['+', '-', '*', '/', '^']);
const VARIABLES = new Set(['x', 'a', 'b', 'c']);
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };
const FUNCTION_SET = new Set<string>(MATH_FUNCTIONS);
const isDigit = (char: string): boolean => char >= '0' && char <= '9';
const isIdentStart = (char: string): boolean => /[A-Za-z_]/.test(char);
const isIdentPart = (char: string): boolean => /[A-Za-z0-9_]/.test(char);

/** 词法分析：数字支持小数与科学计数法（1e-3），其余按单字符符号切 */
export function tokenize(source: string): Token[] {
  if (source.length > EXPRESSION_MAX_LENGTH) {
    throw new MathExpressionError(`表达式过长（上限 ${EXPRESSION_MAX_LENGTH} 字符）`, 0);
  }
  const tokens: Token[] = [];
  let i = 0;
  const push = (type: Token['type'], text: string, position: number, value?: number): void => {
    tokens.push(value === undefined ? { type, text, position } : { type, text, position, value });
  };
  while (i < source.length) {
    const char = source[i] ?? '';
    if (char === ' ' || char === '\t' || char === '\n') {
      i += 1;
    } else if (isDigit(char) || (char === '.' && isDigit(source[i + 1] ?? ''))) {
      const start = i;
      while (isDigit(source[i] ?? '')) i += 1;
      if (source[i] === '.') {
        i += 1;
        while (isDigit(source[i] ?? '')) i += 1;
      }
      if (source[i] === 'e' || source[i] === 'E') {
        const mark = i;
        i += 1;
        if (source[i] === '+' || source[i] === '-') i += 1;
        if (!isDigit(source[i] ?? '')) i = mark;
        else while (isDigit(source[i] ?? '')) i += 1;
      }
      const text = source.slice(start, i);
      const value = Number(text);
      if (!Number.isFinite(value)) throw new MathExpressionError(`数字不合法：${text}`, start);
      push('number', text, start, value);
    } else if (isIdentStart(char)) {
      const start = i;
      while (isIdentPart(source[i] ?? '')) i += 1;
      push('identifier', source.slice(start, i), start);
    } else if (OPERATORS.has(char)) {
      push('operator', char, i);
      i += 1;
    } else if (char === '(' || char === ')') {
      push(char === '(' ? 'lparen' : 'rparen', char, i);
      i += 1;
    } else {
      throw new MathExpressionError(`无法识别的字符「${char}」`, i);
    }
  }
  push('eof', '', source.length);
  return tokens;
}

class Parser {
  private index = 0;
  private depth = 0;
  private readonly tokens: Token[];

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  parse(): ExprNode {
    if (this.peek().type === 'eof') throw new MathExpressionError('表达式为空', 0);
    const node = this.expression();
    const rest = this.peek();
    if (rest.type !== 'eof') {
      // 2x / (x+1)(x-1) 这类隐式乘法最常见，给一句能照做的提示
      const implicit = rest.type === 'number' || rest.type === 'identifier' || rest.type === 'lparen';
      throw new MathExpressionError(
        implicit ? '缺少运算符（例如 2x 请写成 2*x）' : `多余的内容「${rest.text}」`,
        rest.position,
      );
    }
    return node;
  }

  private peek(): Token {
    return this.tokens[this.index] ?? { type: 'eof', text: '', position: 0 };
  }

  private next(): Token {
    const token = this.peek();
    this.index += 1;
    return token;
  }

  private enter(): void {
    this.depth += 1;
    if (this.depth > EXPRESSION_MAX_DEPTH) {
      throw new MathExpressionError(`嵌套层数过多（上限 ${EXPRESSION_MAX_DEPTH} 层）`, this.peek().position);
    }
  }

  private expression(): ExprNode {
    this.enter();
    let left = this.term();
    for (;;) {
      const token = this.peek();
      if (token.type !== 'operator' || (token.text !== '+' && token.text !== '-')) break;
      this.next();
      left = { type: 'binary', op: token.text, left, right: this.term() };
    }
    this.depth -= 1;
    return left;
  }

  private term(): ExprNode {
    let left = this.unary();
    for (;;) {
      const token = this.peek();
      if (token.type !== 'operator' || (token.text !== '*' && token.text !== '/')) break;
      this.next();
      left = { type: 'binary', op: token.text, left, right: this.unary() };
    }
    return left;
  }

  private unary(): ExprNode {
    const token = this.peek();
    if (token.type === 'operator' && (token.text === '+' || token.text === '-')) {
      this.next();
      this.enter();
      const arg = this.unary();
      this.depth -= 1;
      return { type: 'unary', op: token.text, arg };
    }
    return this.power();
  }

  private power(): ExprNode {
    const base = this.primary();
    const token = this.peek();
    if (token.type !== 'operator' || token.text !== '^') return base;
    this.next();
    this.enter();
    // 幂的右侧允许一元负号：2^-1；递归 unary 天然右结合
    const exponent = this.unary();
    this.depth -= 1;
    return { type: 'binary', op: '^', left: base, right: exponent };
  }

  private primary(): ExprNode {
    const token = this.next();
    if (token.type === 'number') return { type: 'number', value: token.value ?? 0 };
    if (token.type === 'lparen') {
      const inner = this.expression();
      const close = this.next();
      if (close.type !== 'rparen') throw new MathExpressionError('缺少右括号「)」', close.position);
      return inner;
    }
    if (token.type === 'identifier') {
      const name = token.text;
      if (name === 'pi' || name === 'e') return { type: 'number', value: CONSTANTS[name] ?? 0 };
      if (VARIABLES.has(name)) return { type: 'variable', name: name as MathVariable };
      if (FUNCTION_SET.has(name)) {
        const open = this.next();
        if (open.type !== 'lparen') {
          throw new MathExpressionError(`函数 ${name} 后面要跟括号，例如 ${name}(x)`, open.position);
        }
        this.enter();
        const arg = this.expression();
        this.depth -= 1;
        const close = this.next();
        if (close.type !== 'rparen') throw new MathExpressionError('缺少右括号「)」', close.position);
        return { type: 'call', name: name as MathFunctionName, arg };
      }
      throw new MathExpressionError(`未知符号「${name}」`, token.position);
    }
    if (token.type === 'eof') throw new MathExpressionError('表达式不完整', token.position);
    throw new MathExpressionError(`这里不该出现「${token.text}」`, token.position);
  }
}

/** 解析表达式；失败抛 MathExpressionError */
export function parseExpression(source: string): ExprNode {
  return new Parser(tokenize(source)).parse();
}

const UNARY: Record<MathFunctionName, (value: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
};

/** 求值：NaN / Infinity 原样返回，由采样器决定在哪断线 */
export function evaluateNode(node: ExprNode, scope: MathScope): number {
  switch (node.type) {
    case 'number':
      return node.value;
    case 'variable':
      return node.name === 'x' ? scope.x : (scope[node.name] ?? 1);
    case 'unary': {
      const value = evaluateNode(node.arg, scope);
      return node.op === '-' ? -value : value;
    }
    case 'binary': {
      const left = evaluateNode(node.left, scope);
      const right = evaluateNode(node.right, scope);
      if (node.op === '+') return left + right;
      if (node.op === '-') return left - right;
      if (node.op === '*') return left * right;
      if (node.op === '/') return left / right;
      return left ** right;
    }
    default:
      return UNARY[node.name](evaluateNode(node.arg, scope));
  }
}

/** 编译一次、采样多次；表达式非法时抛错，调用方负责显示 */
export function compileExpression(source: string): (scope: MathScope) => number {
  const node = parseExpression(source);
  return (scope) => evaluateNode(node, scope);
}
