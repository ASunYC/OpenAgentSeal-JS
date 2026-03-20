/**
 * ID 生成器模块
 * 使用 uuid.v4() 生成唯一 ID，并转换为 8 位短字符串
 */

import { v4 as uuidv4 } from 'uuid';

const shortArray = [
  "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s",
  "t", "u", "v", "w", "x", "y", "z", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S",
  "T", "U", "V", "W", "X", "Y", "Z"
];

/**
 * 生成 8 位短 ID
 * 基于 uuid.v4() 生成的 32 位 UUID，按每 4 位分组，转换为 16 进制后对 62 取余数
 * @returns 8 位短字符串 ID
 */
export function generateShortId(): string {
  const uid = uuidv4().replace(/-/g, "");
  const buffer: string[] = [];
  
  // 32 位 UUID，按每 4 位分组，共 8 组
  for (let i = 0; i < 8; i++) {
    const start = i * 4;
    const end = i * 4 + 4;
    const str = uid.substring(start, end);
    buffer.push(shortArray[parseInt(str, 16) % 62]);
  }
  
  return buffer.join("");
}

/**
 * 生成标准 UUID（不带连字符）
 * @returns 32 位 UUID 字符串
 */
export function generateUuid(): string {
  return uuidv4().replace(/-/g, "");
}