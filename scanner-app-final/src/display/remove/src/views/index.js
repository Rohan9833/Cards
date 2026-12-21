import Page123_1 from "./123/Page1";
import Page123_2 from "./123/Page2";

import Page132_1 from "./231/Page1";
import Page132_2 from "./231/Page2";

import Page213_1 from "./321/Page1";
import Page213_2 from "./321/Page2";

export const VIEWS = {
  "123": [Page123_1, Page123_2],
  "21": [Page123_1, Page123_2],

  "13": [Page132_1, Page132_2],
  "231": [Page132_1, Page132_2],

  "23": [Page213_1, Page213_2],
  "321": [Page213_1, Page213_2],
};