import { assembleArm, disassembleArm } from "./armUtils";
import { expect, describe, it } from "vitest";

const toHexWord = (word: number): string => {
  return [word & 0xff, (word >>> 8) & 0xff, (word >>> 16) & 0xff, (word >>> 24) & 0xff]
    .map((byte) => byte.toString(16).toUpperCase().padStart(2, "0"))
    .join(" ");
};

describe("armUtils", () => {
  describe("disassembleArm", () => {
    it("should disassemble representative instructions", () => {
      expect(disassembleArm(toHexWord(0xe1_a0_00_00))).toBe("mov r0, r0");
      expect(disassembleArm(toHexWord(0xe3_a0_03_01))).toBe("mov r0, #0x4000000");
      expect(disassembleArm(toHexWord(0xe1_2f_ff_1e))).toBe("bx lr");
      expect(disassembleArm(toHexWord(0xe0_81_00_02))).toBe("add r0, r1, r2");
      expect(disassembleArm(toHexWord(0xe2_42_20_01))).toBe("sub r2, r2, #0x1");
      expect(disassembleArm(toHexWord(0xe1_51_00_02))).toBe("cmp r1, r2");
      expect(disassembleArm(toHexWord(0xe1_a0_11_02))).toBe("mov r1, r2, lsl #0x2");
      expect(disassembleArm(toHexWord(0xe1_a0_13_12))).toBe("mov r1, r2, lsl r3");
      expect(disassembleArm(toHexWord(0xe1_a0_10_62))).toBe("mov r1, r2, rrx");
      expect(disassembleArm(toHexWord(0xe5_90_10_04))).toBe("ldr r1, [r0, #0x4]");
      expect(disassembleArm(toHexWord(0xe5_b0_10_04))).toBe("ldr r1, [r0, #0x4]!");
      expect(disassembleArm(toHexWord(0xe4_90_10_04))).toBe("ldr r1, [r0], #0x4");
      expect(disassembleArm(toHexWord(0xe5_9f_00_00))).toBe("ldr r0, [pc]");
      expect(disassembleArm(toHexWord(0xe7_91_00_02))).toBe("ldr r0, [r1, r2]");
      expect(disassembleArm(toHexWord(0xe7_11_00_02))).toBe("ldr r0, [r1, -r2]");
      expect(disassembleArm(toHexWord(0xe1_d0_10_b4))).toBe("ldrh r1, [r0, #0x4]");
      expect(disassembleArm(toHexWord(0xe1_d0_10_d4))).toBe("ldrsb r1, [r0, #0x4]");
      expect(disassembleArm(toHexWord(0xe9_2d_40_10))).toBe("stmdb sp!, {r4, lr}");
      expect(disassembleArm(toHexWord(0xe8_bd_80_10))).toBe("ldmia sp!, {r4, pc}");
      expect(disassembleArm(toHexWord(0xeb_00_00_00))).toBe("bl #0x0");
      expect(disassembleArm(toHexWord(0xea_00_00_10))).toBe("b #0x40");
      expect(disassembleArm(toHexWord(0x0a_00_00_10))).toBe("beq #0x40");
      expect(disassembleArm(toHexWord(0xef_02_00_00))).toBe("swi #0x20000");
      expect(disassembleArm(toHexWord(0xe1_0f_00_00))).toBe("mrs r0, cpsr");
      expect(disassembleArm(toHexWord(0xe1_29_f0_00))).toBe("msr cpsr_fc, r0");
      expect(disassembleArm(toHexWord(0xe0_00_02_91))).toBe("mul r0, r1, r2");
      expect(disassembleArm(toHexWord(0xe0_82_14_93))).toBe("umull r1, r2, r3, r4");
      expect(disassembleArm(toHexWord(0xe1_01_00_92))).toBe("swp r0, r2, [r1]");
    });

    it("should keep condition suffixes", () => {
      expect(disassembleArm(toHexWord(0x03_a0_00_01))).toBe("moveq r0, #0x1");
      expect(disassembleArm(toHexWord(0x13_a0_00_01))).toBe("movne r0, #0x1");
      expect(disassembleArm(toHexWord(0xc3_a0_00_01))).toBe("movgt r0, #0x1");
    });

    it("should emit .word for undefined and coprocessor space", () => {
      expect(disassembleArm(toHexWord(0xf0_00_00_00))).toBe(".word 0xF0000000");
      expect(disassembleArm(toHexWord(0xee_00_00_00))).toBe(".word 0xEE000000");
    });

    it("should emit .hword and .byte for trailing bytes", () => {
      expect(disassembleArm("1E FF 2F E1 01 20 AB")).toBe("bx lr\n.hword 0x2001\n.byte 0xAB");
    });

    it("should show non-canonical immediate rotations explicitly", () => {
      expect(disassembleArm(toHexWord(0xe3_a0_01_01))).toBe("mov r0, #0x40000000");
      expect(disassembleArm(toHexWord(0xe3_a0_00_04))).toBe("mov r0, #0x4");
      expect(disassembleArm(toHexWord(0xe3_a0_0f_01))).toBe("mov r0, #0x1, #0x1E");
      expect(assembleArm("mov r0, #0x1, #0x1E")).toBe(toHexWord(0xe3_a0_0f_01));
    });
  });

  describe("assembleArm", () => {
    it("should assemble representative instructions", () => {
      expect(assembleArm("mov r0, #0x4000000")).toBe(toHexWord(0xe3_a0_03_01));
      expect(assembleArm("bx lr")).toBe(toHexWord(0xe1_2f_ff_1e));
      expect(assembleArm("stmdb sp!, {r4, lr}")).toBe(toHexWord(0xe9_2d_40_10));
      expect(assembleArm("ldmia sp!, {r4, pc}")).toBe(toHexWord(0xe8_bd_80_10));
      expect(assembleArm("swi #0x20000")).toBe(toHexWord(0xef_02_00_00));
      expect(assembleArm(".word 0xF0000000")).toBe(toHexWord(0xf0_00_00_00));
    });

    it("should accept register ranges in lists and decimal immediates", () => {
      expect(assembleArm("stmdb sp!, {r4-r6, lr}")).toBe(toHexWord(0xe9_2d_40_70));
      expect(assembleArm("mov r0, #1")).toBe(toHexWord(0xe3_a0_00_01));
    });

    it("should skip invalid lines", () => {
      expect(assembleArm("mov r0, #0x101")).toBe("");
      expect(assembleArm("hello world")).toBe("");
      expect(assembleArm("ldrt r0, [r1, #0x4]!")).toBe("");
    });
  });

  describe("round trip", () => {
    it("should reassemble pseudo-random words to identical bytes", () => {
      let seed = 0x12_34_56_78;
      const next = (): number => {
        seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
        return seed;
      };

      for (let i = 0; i < 100_000; i++) {
        const word = next();
        const hex = toHexWord(word);
        const program = disassembleArm(hex);
        expect(assembleArm(program), `word 0x${word.toString(16)} -> ${program}`).toBe(hex);
      }
    });

    it("should reassemble structured sweeps to identical bytes", () => {
      const lowPatterns = [0x00_00, 0x00_90, 0x0f_10, 0x10_02, 0x00_b4, 0xf0_00, 0x01_02, 0x40_10];
      for (const low of lowPatterns) {
        for (let high = 0; high <= 0xff_ff; high += 7) {
          const word = ((high << 16) | low) >>> 0;
          const hex = toHexWord(word);
          const program = disassembleArm(hex);
          expect(assembleArm(program), `word 0x${word.toString(16)} -> ${program}`).toBe(hex);
        }
      }
    });
  });
});
