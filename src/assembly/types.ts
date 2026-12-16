export type CpuMode = "thumb" | "arm";

export interface InstructionInfo {
  opcode: string;
  operandPattern: string;
}
