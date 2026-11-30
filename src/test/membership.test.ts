import { describe, expect, it } from 'vitest';
import { eligibleAge } from '@/content/data';
describe('JCI membership eligibility',()=>{it('accepts members aged 18 through 40, inclusive',()=>{expect(eligibleAge(18)).toBe(true);expect(eligibleAge(40)).toBe(true);expect(eligibleAge(17)).toBe(false);expect(eligibleAge(41)).toBe(false);});});
