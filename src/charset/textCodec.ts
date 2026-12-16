import { gen3CharHexMap, gen3HexCharMap } from "./gen3CharMaps";
import { languageMaps, koHexChar2ByteMap } from "./languageMaps";
import type { Language } from "./language";
import type { CharacterMap, Generation, MapType } from "./types";
import { normalizeHex } from "../hex/hexString";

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
