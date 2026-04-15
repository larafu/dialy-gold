import { QuestionSolver } from "./base";
import { q1Solver } from "./q1";
import { q2Solver } from "./q2";
import { q3Solver } from "./q3";
import { q4Solver } from "./q4";
import { q5Solver } from "./q5";
import { q6Solver } from "./q6";
import { q7Solver } from "./q7";
import { q8Solver } from "./q8";
import { q9Solver } from "./q9";
import { q10Solver } from "./q10";
import { q11Solver } from "./q11";
import { q12Solver } from "./q12";
import { q13Solver } from "./q13";
import { q14Solver } from "./q14";
import { q15Solver } from "./q15";
import { q16Solver } from "./q16";
import { q17Solver } from "./q17";
import { q18Solver } from "./q18";
import { q19Solver } from "./q19";
import { q20Solver } from "./q20";

export { runSolver } from "./base";

export const ALL_SOLVERS: QuestionSolver[] = [
  // Discovery
  q1Solver,
  q2Solver,
  q3Solver,
  q4Solver,
  // Tech
  q5Solver,
  q6Solver,
  q7Solver,
  q8Solver,
  q9Solver,
  // Competitive
  q10Solver,
  q11Solver,
  q12Solver,
  // Trends
  q13Solver,
  q14Solver,
  q15Solver,
  q16Solver,
  // Action
  q17Solver,
  q18Solver,
  q19Solver,
  q20Solver,
];
