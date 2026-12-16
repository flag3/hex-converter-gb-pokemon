import { instructionMap, instructionCBMap } from "./instructionMaps";
import type { Generation } from "../charset/types";
import type { CpuMode, InstructionInfo } from "./types";
import { assembleArm, disassembleArm } from "./arm";
import { assembleThumb, disassembleThumb } from "./thumb";
import { normalizeHex } from "../hex/hexString";

// Missing/partial operand bytes stay as "*" placeholders (e.g. "A" -> "A*", absent -> "**")
const operandByte = (operand: string | undefined): string => {
  return operand ? operand.padEnd(2, "*") : "**";
};

const processOperands = (
  instruction: string,
  operands: Array<string>,
  operandCount: number,
): string => {
  if (operandCount === 2) {
    return instruction.replace("**", operandByte(operands[1]) + operandByte(operands[0]));
  }
  if (operandCount === 1) {
    return instruction.replace("*", operandByte(operands[0]));
  }
  return instruction;
};

export const hexToProgram = (hex: string, gen: Generation, cpuMode: CpuMode = "thumb"): string => {
  if (gen === "3") {
    return cpuMode === "arm" ? disassembleArm(hex) : disassembleThumb(hex);
  }

  const hexArray = normalizeHex(hex);
  const result = [];

  for (let i = 0; i < hexArray.length; i++) {
    let instruction: string;

    if (hexArray[i] === "CB") {
      instruction = instructionCBMap[hexArray[++i]] || instructionMap[hexArray[i - 1]];
    } else {
      instruction = instructionMap[hexArray[i]] || "";
    }

    const operandCount = (instruction.match(/\*/g) || []).length;
    const operands = hexArray.slice(i + 1, i + 1 + operandCount);

    instruction = processOperands(instruction, operands, operandCount);
    i += operandCount;

    result.push(instruction);
  }

  return result.join("\n");
};

const instructionInfoMap: { [instruction: string]: Array<InstructionInfo> } = {};
for (const [hex, template] of Object.entries(instructionMap)) {
  const firstSpaceIndex = template.indexOf(" ");
  const instruction = firstSpaceIndex === -1 ? template : template.slice(0, firstSpaceIndex);
  const operandPattern = firstSpaceIndex === -1 ? "" : template.slice(firstSpaceIndex + 1).trim();
  (instructionInfoMap[instruction] ??= []).push({ opcode: hex, operandPattern });
}

const cbInstructionInfoMap: { [instruction: string]: Array<InstructionInfo> } = {};
for (const [hex, template] of Object.entries(instructionCBMap)) {
  const normalizedTemplate = template.replaceAll(/\s+/g, " ");
  (cbInstructionInfoMap[normalizedTemplate] ??= []).push({ opcode: hex, operandPattern: "" });
}

const patternToRegex = (pattern: string): RegExp => {
  let regexStr = "";
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === "*") {
      if (i + 1 < pattern.length && pattern[i + 1] === "*") {
        regexStr += "([0-9A-Fa-f]{4})";
        i++;
      } else {
        regexStr += "([0-9A-Fa-f]{2})";
      }
    } else if (pattern[i] === ",") {
      regexStr += String.raw`\s*,\s*`;
    } else {
      const specialChars = /[.*+?^=!:${}()|[\]/\\]/;
      if (specialChars.test(pattern[i])) {
        regexStr += "\\" + pattern[i];
      } else {
        regexStr += pattern[i];
      }
    }
  }
  return new RegExp(`^${regexStr}$`);
};

const parseInstruction = (
  instructionPart: string,
  operandPart: string,
  map: { [instruction: string]: Array<InstructionInfo> },
): { opcode: string; operandsHex: string } | null => {
  if (!map[instructionPart]) {
    return null;
  }

  for (const { opcode, operandPattern } of map[instructionPart]) {
    if (operandPattern === "" && operandPart.length === 0) {
      return { opcode, operandsHex: "" };
    }

    const match = operandPart.match(patternToRegex(operandPattern));
    if (!match) {
      continue;
    }

    const operandsHex = match
      .slice(1)
      .map((wildcard) => {
        if (operandPattern.includes("**")) {
          return `${wildcard.slice(2, 4)} ${wildcard.slice(0, 2)}`;
        }
        return wildcard;
      })
      .join(" ")
      .toUpperCase();

    return { opcode, operandsHex };
  }

  return null;
};

export const programToHex = (
  program: string,
  gen: Generation,
  cpuMode: CpuMode = "thumb",
): string => {
  if (gen === "3") {
    return cpuMode === "arm" ? assembleArm(program) : assembleThumb(program);
  }

  const lines = program.split("\n");

  return lines
    .map((line) => {
      line = line.replaceAll(/\s+/g, " ").trim();

      if (cbInstructionInfoMap[line]) {
        const { opcode } = cbInstructionInfoMap[line][0];
        return `CB ${opcode}`;
      }

      const firstSpaceIndex = line.indexOf(" ");
      const instructionPart = firstSpaceIndex === -1 ? line : line.slice(0, firstSpaceIndex);
      const operandPart = firstSpaceIndex === -1 ? "" : line.slice(firstSpaceIndex + 1);

      const parsed = parseInstruction(instructionPart, operandPart, instructionInfoMap);
      if (!parsed) {
        return "";
      }

      const { opcode, operandsHex } = parsed;
      return operandsHex ? `${opcode} ${operandsHex}` : opcode;
    })
    .filter(Boolean)
    .join(" ");
};
