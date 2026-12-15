import { gen3CharHexMap, gen3HexCharMap } from "./../constants/gen3CharMaps";
import { instructionMap, instructionCBMap } from "./../constants/instructionMaps";
import { languageMaps, koHexChar2ByteMap } from "./../constants/languageMaps";
import type {
  CharacterMap,
  CpuMode,
  Language,
  Generation,
  MapType,
  InstructionInfo,
} from "./../types";
import { assembleArm, disassembleArm } from "./armUtils";
import { assembleThumb, disassembleThumb } from "./thumbUtils";
import { normalizeHex } from "./validationUtils";

const JAPANESE_VOICED_MARK = "\u3099";
const JAPANESE_SEMI_VOICED_MARK = "\u309A";

const KOREAN_TWOBYTE_HEX_MIN = "00";
const KOREAN_TWOBYTE_HEX_MAX = "0A";

const getMap = (language: Language, gen: Generation, type: MapType): CharacterMap => {
  // Generation III uses a single (Japanese-based) character set for every UI language
  if (gen === "3") {
    return type === "hex" ? gen3HexCharMap : gen3CharHexMap;
  }

  const languageMap = languageMaps[language];
  return gen === "2" ? languageMap.gen2[type] : languageMap.gen1[type];
};

export const textToHex = (text: string, language: Language, gen: Generation): string => {
  const result = [];
  const map = getMap(language, gen, "char");

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if ([JAPANESE_VOICED_MARK, JAPANESE_SEMI_VOICED_MARK].includes(nextChar)) {
      const combinedChar = char + nextChar;
      result.push(map[combinedChar] || "");
      i++;
    } else {
      result.push(map[char] || "");
    }
  }

  return result.join(" ");
};

export const hexToText = (hex: string, language: Language, gen: Generation): string => {
  const hexArray = normalizeHex(hex);
  const map = getMap(language, gen, "hex");

  if (language === "ko" && gen !== "3") {
    const result = [];
    for (let i = 0; i < hexArray.length; i++) {
      const hex = hexArray[i];
      if (
        hex >= KOREAN_TWOBYTE_HEX_MIN &&
        hex <= KOREAN_TWOBYTE_HEX_MAX &&
        i + 1 < hexArray.length
      ) {
        const nextHex = hexArray[i + 1];
        result.push(koHexChar2ByteMap[hex]?.[nextHex]);
        i++;
      } else {
        result.push(map[hex]);
      }
    }
    return result.join("");
  }

  return hexArray.map((hex) => map[hex] || "").join("");
};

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
