import type { CpuMode } from "../assembly/types";
import type { Language } from "../charset/language";
import type { Generation } from "../charset/types";
import { isLanguage } from "../charset/language";
import { hexToProgram, programToHex } from "../assembly/program";
import { textToHex, hexToText } from "../charset/textCodec";
import { sanitizeHex } from "../hex/hexString";
import { useState } from "react";
import { useTranslation } from "react-i18next";

export const useHexConverter = () => {
  const { i18n } = useTranslation();
  const resolvedLanguage = i18n.resolvedLanguage;
  const language: Language =
    resolvedLanguage && isLanguage(resolvedLanguage) ? resolvedLanguage : "en";
  const [gen, setGen] = useState<Generation>("1");
  const [cpuMode, setCpuMode] = useState<CpuMode>("thumb");
  const [text, setText] = useState("");
  const [hex, setHex] = useState("");
  const [program, setProgram] = useState("");

  const updateFromText = (newText: string) => {
    const newHex = textToHex(newText, language, gen);
    setText(newText);
    setHex(newHex);
    setProgram(hexToProgram(newHex, gen, cpuMode));
  };

  const updateFromHex = (newHex: string) => {
    const cleanedHex = sanitizeHex(newHex);
    setHex(cleanedHex);
    setText(hexToText(cleanedHex, language, gen));
    setProgram(hexToProgram(cleanedHex, gen, cpuMode));
  };

  const updateFromProgram = (newProgram: string) => {
    const newHex = programToHex(newProgram, gen, cpuMode);
    setProgram(newProgram);
    setHex(newHex);
    setText(hexToText(newHex, language, gen));
  };

  const clear = () => {
    setText("");
    setHex("");
    setProgram("");
  };

  return {
    language,
    gen,
    setGen,
    cpuMode,
    setCpuMode,
    text,
    hex,
    program,
    updateFromText,
    updateFromHex,
    updateFromProgram,
    clear,
  };
};
