import { describe, it, expect } from 'vitest';
import { toSafeNumber, isValidExcelExtension } from './numberUtils';

describe('toSafeNumber', () => {
  it('null을 0으로 변환', () => {
    expect(toSafeNumber(null)).toBe(0);
  });

  it('undefined를 0으로 변환', () => {
    expect(toSafeNumber(undefined)).toBe(0);
  });

  it('빈 문자열을 0으로 변환', () => {
    expect(toSafeNumber('')).toBe(0);
    expect(toSafeNumber('   ')).toBe(0);
  });

  it('비숫자 문자열을 0으로 변환', () => {
    expect(toSafeNumber('abc')).toBe(0);
    expect(toSafeNumber('12abc')).toBe(0);
  });

  it('유효한 숫자를 그대로 반환', () => {
    expect(toSafeNumber(42)).toBe(42);
    expect(toSafeNumber(0)).toBe(0);
    expect(toSafeNumber(-5.5)).toBe(-5.5);
  });

  it('숫자 문자열을 숫자로 변환', () => {
    expect(toSafeNumber('42')).toBe(42);
    expect(toSafeNumber('3.14')).toBe(3.14);
    expect(toSafeNumber('-10')).toBe(-10);
  });

  it('NaN을 0으로 변환', () => {
    expect(toSafeNumber(NaN)).toBe(0);
  });

  it('Infinity를 0으로 변환', () => {
    expect(toSafeNumber(Infinity)).toBe(0);
    expect(toSafeNumber(-Infinity)).toBe(0);
  });
});

describe('isValidExcelExtension', () => {
  it('.xls 확장자 허용', () => {
    expect(isValidExcelExtension('data.xls')).toBe(true);
  });

  it('.xlsx 확장자 허용', () => {
    expect(isValidExcelExtension('data.xlsx')).toBe(true);
  });

  it('대소문자 구분 없이 허용', () => {
    expect(isValidExcelExtension('DATA.XLS')).toBe(true);
    expect(isValidExcelExtension('file.XLSX')).toBe(true);
    expect(isValidExcelExtension('file.Xls')).toBe(true);
  });

  it('다른 확장자 거부', () => {
    expect(isValidExcelExtension('data.csv')).toBe(false);
    expect(isValidExcelExtension('data.pdf')).toBe(false);
    expect(isValidExcelExtension('data.txt')).toBe(false);
    expect(isValidExcelExtension('data.xlsm')).toBe(false);
  });
});
