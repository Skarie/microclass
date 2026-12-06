import { describe, expect, it } from 'vitest';
import {
  EXPRESSION_MAX_LENGTH,
  MathExpressionError,
  compileExpression,
  evaluateNode,
  parseExpression,
} from '../src/views/quiz/draft-math/parser';

/**
 * 函数表达式解析器：递归下降、白名单标识符、不用 eval。
 * 这里覆盖运算优先级、右结合幂、函数/常量/参数、错误位置与安全边界。
 */
const value = (source: string, x = 0, params: { a?: number; b?: number; c?: number } = {}): number =>
  evaluateNode(parseExpression(source), { x, ...params });

describe('函数表达式：语法与优先级', () => {
  it('四则运算按优先级求值', () => {
    expect(value('2+3*4')).toBe(14);
    expect(value('(2+3)*4')).toBe(20);
    expect(value('10/4')).toBe(2.5);
    expect(value('1-2-3')).toBe(-4);
  });

  it('幂是右结合，并且允许负指数', () => {
    expect(value('2^3^2')).toBe(512);
    expect(value('2^-1')).toBe(0.5);
    expect(value('-x^2', 3)).toBe(-9);
  });

  it('一元正负号可叠加', () => {
    expect(value('--3')).toBe(3);
    expect(value('-(-3)')).toBe(3);
    expect(value('+(-2)')).toBe(-2);
  });

  it('支持小数与科学计数法', () => {
    expect(value('.5')).toBe(0.5);
    expect(value('1e-3')).toBe(0.001);
    expect(value('2.5E2')).toBe(250);
  });

  it('pi 与 e 是常量', () => {
    expect(value('pi')).toBeCloseTo(Math.PI);
    expect(value('2*pi')).toBeCloseTo(2 * Math.PI);
    expect(value('e')).toBeCloseTo(Math.E);
  });

  it('变量 x 与参数 a/b/c，缺省参数为 1', () => {
    expect(value('x', 3)).toBe(3);
    expect(value('a*x+b', 2, { a: 3, b: 4 })).toBe(10);
    expect(value('a+b+c')).toBe(3);
    expect(value('a+b+c', 0, { a: -5, b: 0.5, c: 2 })).toBe(-2.5);
  });

  it('13 个函数都能调用', () => {
    expect(value('sin(pi/2)')).toBeCloseTo(1);
    expect(value('cos(0)')).toBe(1);
    expect(value('tan(0)')).toBe(0);
    expect(value('asin(1)')).toBeCloseTo(Math.PI / 2);
    expect(value('acos(1)')).toBe(0);
    expect(value('atan(1)')).toBeCloseTo(Math.PI / 4);
    expect(value('sqrt(9)')).toBe(3);
    expect(value('abs(-2.5)')).toBe(2.5);
    expect(value('ln(e)')).toBeCloseTo(1);
    expect(value('log(1000)')).toBeCloseTo(3);
    expect(value('exp(1)')).toBeCloseTo(Math.E);
    expect(value('floor(2.9)')).toBe(2);
    expect(value('ceil(2.1)')).toBe(3);
  });

  it('函数可以嵌套，参数表达式也可以', () => {
    expect(value('sin(x^2)+cos(2*x)', 1)).toBeCloseTo(Math.sin(1) + Math.cos(2));
    expect(value('sqrt(abs(a*x))', 2, { a: -8 })).toBe(4);
  });

  it('除以 0 返回 Infinity 而不是抛错', () => {
    expect(value('1/0')).toBe(Infinity);
    expect(Number.isNaN(value('0/0'))).toBe(true);
    expect(Number.isNaN(value('sqrt(-1)'))).toBe(true);
  });

  it('compileExpression 可复用同一棵 AST', () => {
    const fn = compileExpression('a*x^2');
    expect(fn({ x: 2, a: 3 })).toBe(12);
    expect(fn({ x: -1, a: 2 })).toBe(2);
  });
});

describe('函数表达式：错误与安全边界', () => {
  const errorOf = (source: string): MathExpressionError => {
    try {
      parseExpression(source);
    } catch (error) {
      if (error instanceof MathExpressionError) return error;
      throw error;
    }
    throw new Error(`预期解析失败：${source}`);
  };

  it('隐式乘法给出可照做的提示与位置', () => {
    const error = errorOf('2x');
    expect(error.message).toContain('缺少运算符');
    expect(error.position).toBe(1);
  });

  it('未知符号被白名单拦住', () => {
    expect(errorOf('foo(x)').message).toContain('未知符号');
    expect(errorOf('constructor').message).toContain('未知符号');
    expect(errorOf('SIN(x)').message).toContain('未知符号');
  });

  it('括号不配对报位置', () => {
    const error = errorOf('sin(x');
    expect(error.message).toContain('缺少右括号');
    expect(error.position).toBeGreaterThan(0);
  });

  it('空表达式、孤立运算符与非法字符', () => {
    expect(errorOf('   ').message).toContain('表达式为空');
    expect(errorOf('x^2+').message).toContain('表达式不完整');
    expect(errorOf('x@2').message).toContain('无法识别的字符');
  });

  it('函数必须带括号', () => {
    expect(errorOf('sin x').message).toContain('后面要跟括号');
  });

  it('超长表达式被拒绝', () => {
    const error = errorOf(`1+${'1+'.repeat(EXPRESSION_MAX_LENGTH)}1`);
    expect(error.message).toContain('表达式过长');
  });

  it('嵌套过深被拒绝，不会爆栈', () => {
    const error = errorOf(`${'('.repeat(40)}x${')'.repeat(40)}`);
    expect(error.message).toContain('嵌套层数过多');
  });

  it('源码里没有 eval / Function 逃生通道', () => {
    expect(() => parseExpression('eval(x)')).toThrow(MathExpressionError);
    expect(() => parseExpression('Function(x)')).toThrow(MathExpressionError);
    expect(() => parseExpression('constructor')).toThrow(MathExpressionError);
  });
});
