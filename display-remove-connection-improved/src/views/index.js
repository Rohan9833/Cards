import Page123_1 from "./123/Page1";
import Page123_2 from "./123/Page2";

import Page132_1 from "./132/Page1";
import Page132_2 from "./132/Page2";

import Page213_1 from "./213/Page1";
import Page213_2 from "./213/Page2";

import Page231_1 from "./231/Page1";
import Page231_2 from "./231/Page2";

import Page312_1 from "./312/Page1";
import Page312_2 from "./312/Page2";

import Page321_1 from "./321/Page1";
import Page321_2 from "./321/Page2";

export const VIEWS = {
  "123": [Page123_1, Page123_2],
  "132": [Page132_1, Page132_2],
  "213": [Page213_1, Page213_2],
  "231": [Page231_1, Page231_2],
  "312": [Page312_1, Page312_2],
  "321": [Page321_1, Page321_2],
};

export const QUESTIONNAIRE_VIEWS = {
  HEADACHE: Page123_1,
  CHEST_PAIN: Page132_1,
  MILD: Page213_1,
  SEVERE: Page231_1,
  LESS_THAN_ONE_DAY: Page312_1,
  MORE_THAN_ONE_DAY: Page321_1,
};