// Utils/scannerConfig.js

// Light validation so a typo in a scanner config can't ship a broken scanner.
// The app also merges these values over safe defaults.

const isObj = (v) =>
  v && typeof v === "object" && !Array.isArray(v);

const isIdList = (v, min = 1) =>
  Array.isArray(v) &&
  v.length >= min &&
  v.every((n) => Number.isInteger(n) && n >= 0);

const isPosNum = (v) =>
  typeof v === "number" &&
  Number.isFinite(v) &&
  v >= 0;

/*
 * Dynamic CSS values can be:
 *
 * 20
 * "20px"
 * "100%"
 * "min(520px, 90vw)"
 * "clamp(28px, 5vw, 44px)"
 * "10px auto"
 * "1fr"
 *
 * We allow both numbers and non-empty strings.
 */
const isCssValue = (v) =>
  (typeof v === "number" &&
    Number.isFinite(v) &&
    v >= 0) ||
  (typeof v === "string" &&
    v.trim().length > 0);

const NUMERIC = [
  "stableFrames",
  "lostFrames",
  "detectInterval",
  "maxWidth",
  "tickMs",
];

function validateMessage(m, errors) {
  if (m === undefined) return;

  if (
    !isObj(m) ||
    typeof m.type !== "string" ||
    !m.type ||
    typeof m.field !== "string" ||
    !m.field
  ) {
    errors.push(
      'message must be { type: "SEQUENCE", field: "sequence" }'
    );
  }
}

/* -------------------------------------------------------
   Questionnaire validation
------------------------------------------------------- */

function validateQuestionnaire(config, errors) {
  if (config.questions === undefined) {
    errors.push("questions is required");
  } else if (!Array.isArray(config.questions)) {
    errors.push("questions must be an array");
  } else {
    if (config.questions.length !== 3) {
      errors.push("questions must contain exactly 3 questions");
    }

    config.questions.forEach((question, index) => {
      if (!isObj(question)) {
        errors.push(`questions[${index}] must be an object`);
        return;
      }

      if (
        typeof question.id !== "string" ||
        !question.id.trim()
      ) {
        errors.push(
          `questions[${index}].id must be a non-empty string`
        );
      }

      if (
        typeof question.question !== "string" ||
        !question.question.trim()
      ) {
        errors.push(
          `questions[${index}].question must be a non-empty string`
        );
      }

      if (
        !Array.isArray(question.options) ||
        question.options.length < 2
      ) {
        errors.push(
          `questions[${index}].options must contain at least 2 options`
        );
        return;
      }

      question.options.forEach((option, optionIndex) => {
        if (!isObj(option)) {
          errors.push(
            `questions[${index}].options[${optionIndex}] must be an object`
          );
          return;
        }

        if (
          typeof option.id !== "string" ||
          !option.id.trim()
        ) {
          errors.push(
            `questions[${index}].options[${optionIndex}].id must be a non-empty string`
          );
        }

        if (
          typeof option.label !== "string" ||
          !option.label.trim()
        ) {
          errors.push(
            `questions[${index}].options[${optionIndex}].label must be a non-empty string`
          );
        }

        if (
          option.value !== undefined &&
          (
            typeof option.value !== "string" ||
            !option.value.trim()
          )
        ) {
          errors.push(
            `questions[${index}].options[${optionIndex}].value must be a non-empty string`
          );
        }
      });
    });
  }

  /* -----------------------------------------------------
     UI validation
  ----------------------------------------------------- */

  if (config.ui !== undefined) {
    if (!isObj(config.ui)) {
      errors.push("ui must be an object");
      return;
    }

    const ui = config.ui;

    // Colors
    for (const key of [
      "background",
      "textColor",
      "primaryColor",
    ]) {
      if (
        ui[key] !== undefined &&
        (
          typeof ui[key] !== "string" ||
          !ui[key].trim()
        )
      ) {
        errors.push(
          `ui.${key} must be a non-empty string`
        );
      }
    }

    /* ---------------------------------------------------
       Question UI
    --------------------------------------------------- */

    if (ui.question !== undefined) {
      if (!isObj(ui.question)) {
        errors.push("ui.question must be an object");
      } else {
        if (
          ui.question.fontSize !== undefined &&
          !isPosNum(ui.question.fontSize)
        ) {
          errors.push(
            "ui.question.fontSize must be a number >= 0"
          );
        }

        if (
          ui.question.fontWeight !== undefined &&
          !(
            Number.isInteger(ui.question.fontWeight) &&
            ui.question.fontWeight >= 100 &&
            ui.question.fontWeight <= 900
          )
        ) {
          errors.push(
            "ui.question.fontWeight must be an integer between 100 and 900"
          );
        }

        if (
          ui.question.color !== undefined &&
          typeof ui.question.color !== "string"
        ) {
          errors.push(
            "ui.question.color must be a string"
          );
        }
      }
    }

    /* ---------------------------------------------------
       Option UI
    --------------------------------------------------- */

    if (ui.option !== undefined) {
      if (!isObj(ui.option)) {
        errors.push("ui.option must be an object");
      } else {
        for (const key of [
          "background",
          "color",
          "borderColor",
          "selectedBackground",
          "selectedColor",
        ]) {
          if (
            ui.option[key] !== undefined &&
            (
              typeof ui.option[key] !== "string" ||
              !ui.option[key].trim()
            )
          ) {
            errors.push(
              `ui.option.${key} must be a non-empty string`
            );
          }
        }

        if (
          ui.option.borderRadius !== undefined &&
          !isPosNum(ui.option.borderRadius)
        ) {
          errors.push(
            "ui.option.borderRadius must be a number >= 0"
          );
        }

        if (
          ui.option.padding !== undefined &&
          !isPosNum(ui.option.padding)
        ) {
          errors.push(
            "ui.option.padding must be a number >= 0"
          );
        }

        if (
          ui.option.fontSize !== undefined &&
          !isPosNum(ui.option.fontSize)
        ) {
          errors.push(
            "ui.option.fontSize must be a number >= 0"
          );
        }

        if (
          ui.option.fontWeight !== undefined &&
          !(
            Number.isInteger(ui.option.fontWeight) &&
            ui.option.fontWeight >= 100 &&
            ui.option.fontWeight <= 900
          )
        ) {
          errors.push(
            "ui.option.fontWeight must be an integer between 100 and 900"
          );
        }
      }
    }

    /* ---------------------------------------------------
       Progress UI
    --------------------------------------------------- */

    if (ui.progress !== undefined) {
      if (!isObj(ui.progress)) {
        errors.push("ui.progress must be an object");
      } else {
        if (
          ui.progress.enabled !== undefined &&
          typeof ui.progress.enabled !== "boolean"
        ) {
          errors.push(
            "ui.progress.enabled must be boolean"
          );
        }

        for (const key of [
          "color",
          "background",
        ]) {
          if (
            ui.progress[key] !== undefined &&
            (
              typeof ui.progress[key] !== "string" ||
              !ui.progress[key].trim()
            )
          ) {
            errors.push(
              `ui.progress.${key} must be a non-empty string`
            );
          }
        }

        if (
          ui.progress.height !== undefined &&
          !isPosNum(ui.progress.height)
        ) {
          errors.push(
            "ui.progress.height must be a number >= 0"
          );
        }
      }
    }
  }
}

/* -------------------------------------------------------
   Dynamic scanner validation
------------------------------------------------------- */

/*
 * Validate styles used by the generic dynamic renderer.
 *
 * IMPORTANT:
 *
 * CSS properties are intentionally allowed to use either:
 *
 * number:
 *   width: 500
 *
 * or CSS string:
 *   width: "100%"
 *   width: "min(520px, 90vw)"
 *
 * This keeps the dynamic renderer generic and allows the
 * backend to control responsive layouts.
 */
function validateDynamicStyle(style, path, errors) {
  if (style === undefined) return;

  if (!isObj(style)) {
    errors.push(`${path} must be an object`);
    return;
  }

  const stringProperties = [
    "background",
    "color",
    "borderColor",
    "textAlign",
    "fontFamily",
    "display",
    "flexDirection",
    "alignItems",
    "justifyContent",
    "flexWrap",
    "position",
    "overflow",
    "overflowX",
    "overflowY",
    "boxSizing",
    "cursor",
    "textTransform",
    "whiteSpace",
    "objectFit",
    "verticalAlign",
  ];

  for (const key of stringProperties) {
    if (
      style[key] !== undefined &&
      typeof style[key] !== "string"
    ) {
      errors.push(
        `${path}.${key} must be a string`
      );
    }
  }

  /*
   * These values can be numbers OR CSS strings.
   *
   * Examples:
   *
   * fontSize: 24
   * fontSize: "24px"
   * fontSize: "clamp(28px, 5vw, 44px)"
   *
   * width: 500
   * width: "100%"
   * width: "min(520px, 90vw)"
   *
   * padding: 20
   * padding: "20px 24px"
   */
  const cssValueProperties = [
    "fontSize",
    "fontWeight",

    "padding",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",

    "margin",
    "marginTop",
    "marginRight",
    "marginBottom",
    "marginLeft",

    "gap",
    "rowGap",
    "columnGap",

    "borderRadius",

    "width",
    "height",
    "maxWidth",
    "maxHeight",
    "minWidth",
    "minHeight",

    "lineHeight",

    "top",
    "right",
    "bottom",
    "left",

    "flex",
    "flexGrow",
    "flexShrink",
    "order",

    "opacity",
    "zIndex",
  ];

  for (const key of cssValueProperties) {
    if (style[key] === undefined) continue;

    if (!isCssValue(style[key])) {
      errors.push(
        `${path}.${key} must be a number or non-empty CSS string`
      );
    }
  }
}

/* -------------------------------------------------------
   Dynamic action validation
------------------------------------------------------- */

function validateDynamicAction(action, path, errors) {
  if (action === undefined) return;

  if (!isObj(action)) {
    errors.push(`${path} must be an object`);
    return;
  }

  const allowedActions = [
    "send",
    "set",
    "next",
    "back",
    "reset",
  ];

  if (
    typeof action.type !== "string" ||
    !allowedActions.includes(action.type)
  ) {
    errors.push(
      `${path}.type must be one of: ${allowedActions.join(", ")}`
    );

    return;
  }

  switch (action.type) {
    case "send":
      if (!isObj(action.message)) {
        errors.push(
          `${path}.message must be an object`
        );
      }
      break;

    case "set":
      if (
        typeof action.key !== "string" ||
        !action.key.trim()
      ) {
        errors.push(
          `${path}.key must be a non-empty string`
        );
      }

      if (action.value === undefined) {
        errors.push(
          `${path}.value is required`
        );
      }
      break;

    case "next":
    case "back":
    case "reset":
      break;
  }
}

/* -------------------------------------------------------
   Dynamic component validation
------------------------------------------------------- */

function validateDynamicComponent(
  component,
  path,
  errors
) {
  if (!isObj(component)) {
    errors.push(`${path} must be an object`);
    return;
  }

  const allowedTypes = [
    "screen",
    "container",
    "column",
    "row",
    "text",
    "button",
    "progress",
    "spacer",
  ];

  if (
    typeof component.type !== "string" ||
    !allowedTypes.includes(component.type)
  ) {
    errors.push(
      `${path}.type must be one of: ${allowedTypes.join(", ")}`
    );

    return;
  }

  validateDynamicStyle(
    component.style,
    `${path}.style`,
    errors
  );

  switch (component.type) {
    case "screen":
    case "container":
    case "column":
    case "row":
      if (component.children !== undefined) {
        if (!Array.isArray(component.children)) {
          errors.push(
            `${path}.children must be an array`
          );
        } else {
          component.children.forEach(
            (child, index) => {
              validateDynamicComponent(
                child,
                `${path}.children[${index}]`,
                errors
              );
            }
          );
        }
      }
      break;

    case "text":
      if (
        typeof component.text !== "string"
      ) {
        errors.push(
          `${path}.text must be a string`
        );
      }
      break;

    case "button":
      if (
        typeof component.text !== "string" ||
        !component.text.trim()
      ) {
        errors.push(
          `${path}.text must be a non-empty string`
        );
      }

      if (component.actions !== undefined) {
        if (!Array.isArray(component.actions)) {
          errors.push(
            `${path}.actions must be an array`
          );
        } else {
          component.actions.forEach(
            (action, index) => {
              validateDynamicAction(
                action,
                `${path}.actions[${index}]`,
                errors
              );
            }
          );
        }
      }

      break;

    case "progress":
      if (
        component.value !== undefined &&
        !isPosNum(component.value)
      ) {
        errors.push(
          `${path}.value must be a number >= 0`
        );
      }

      if (
        component.max !== undefined &&
        !isPosNum(component.max)
      ) {
        errors.push(
          `${path}.max must be a number >= 0`
        );
      }

      break;

    case "spacer":
      if (
        component.size !== undefined &&
        !isPosNum(component.size)
      ) {
        errors.push(
          `${path}.size must be a number >= 0`
        );
      }

      break;
  }
}

/* -------------------------------------------------------
   Dynamic config validation
------------------------------------------------------- */

function validateDynamicConfig(config, errors) {
  if (!Array.isArray(config.screens)) {
    errors.push("screens must be an array");
    return;
  }

  if (config.screens.length === 0) {
    errors.push(
      "screens must contain at least one screen"
    );

    return;
  }

  const screenIds = new Set();

  config.screens.forEach((screen, index) => {
    const path = `screens[${index}]`;

    if (!isObj(screen)) {
      errors.push(`${path} must be an object`);
      return;
    }

    if (
      typeof screen.id !== "string" ||
      !screen.id.trim()
    ) {
      errors.push(
        `${path}.id must be a non-empty string`
      );
    } else if (screenIds.has(screen.id)) {
      errors.push(
        `${path}.id must be unique`
      );
    } else {
      screenIds.add(screen.id);
    }

    if (screen.type !== "screen") {
      errors.push(
        `${path}.type must be "screen"`
      );
    }

    if (!Array.isArray(screen.children)) {
      errors.push(
        `${path}.children must be an array`
      );

      return;
    }

    screen.children.forEach((child, childIndex) => {
      validateDynamicComponent(
        child,
        `${path}.children[${childIndex}]`,
        errors
      );
    });
  });
}

/* -------------------------------------------------------
   Main scanner config validation
------------------------------------------------------- */

function validateConfig(engine, config = {}) {
  const errors = [];

  if (!isObj(config)) {
    return ["config must be an object"];
  }

  /*
   * Common numeric scanner settings.
   */
  for (const k of NUMERIC) {
    if (
      config[k] !== undefined &&
      !isPosNum(config[k])
    ) {
      errors.push(
        `${k} must be a number >= 0`
      );
    }
  }

  /*
   * Common boolean setting.
   */
  if (
    config.logScans !== undefined &&
    typeof config.logScans !== "boolean"
  ) {
    errors.push(
      "logScans must be boolean"
    );
  }

  /*
   * Optional message configuration.
   */
  validateMessage(
    config.message,
    errors
  );

  /*
   * Engine-specific validation.
   */
  switch (engine) {
    case "aruco-sequence":
      if (
        config.markerIds !== undefined &&
        !isIdList(config.markerIds, 2)
      ) {
        errors.push(
          "markerIds must be a list of 2+ integers"
        );
      }

      break;

    case "aruco-missing":
      if (
        config.markerIds !== undefined &&
        !isIdList(config.markerIds, 2)
      ) {
        errors.push(
          "markerIds must be a list of 2+ integers"
        );
      }

      if (
        config.sequenceByMissing !== undefined
      ) {
        if (
          !isObj(config.sequenceByMissing) ||
          !Object.values(
            config.sequenceByMissing
          ).every(
            (v) => typeof v === "string"
          )
        ) {
          errors.push(
            "sequenceByMissing must map markerId -> string"
          );
        } else if (
          isIdList(config.markerIds, 2)
        ) {
          const missing =
            config.markerIds.filter(
              (id) =>
                !(String(id) in config.sequenceByMissing)
            );

          if (missing.length) {
            errors.push(
              `sequenceByMissing has no value for marker(s): ${missing.join(", ")}`
            );
          }
        }
      }

      break;

    case "aruco-rotation":
      if (
        config.markerIds !== undefined &&
        !isIdList(config.markerIds, 2)
      ) {
        errors.push(
          "markerIds must be a list of 2+ integers"
        );
      }

      if (
        config.bucketSize !== undefined &&
        !(
          isPosNum(config.bucketSize) &&
          config.bucketSize > 0 &&
          config.bucketSize <= 180
        )
      ) {
        errors.push(
          "bucketSize must be 1-180"
        );
      }

      if (
        config.referenceAngle !== undefined &&
        typeof config.referenceAngle !== "number"
      ) {
        errors.push(
          "referenceAngle must be a number"
        );
      }

      break;

    case "aruco-position":
      if (
        config.markerIds !== undefined &&
        !isIdList(config.markerIds, 1)
      ) {
        errors.push(
          "markerIds must be a list of integers"
        );
      }

      if (
        config.lineY !== undefined &&
        !(
          isPosNum(config.lineY) &&
          config.lineY <= 1
        )
      ) {
        errors.push(
          "lineY must be between 0 and 1"
        );
      }

      for (const k of [
        "aboveValue",
        "belowValue",
      ]) {
        if (
          config[k] !== undefined &&
          typeof config[k] !== "string"
        ) {
          errors.push(
            `${k} must be a string`
          );
        }
      }

      break;

    case "aruco-layout":
      for (const k of [
        "topId",
        "bottomLeftId",
        "bottomRightId",
      ]) {
        if (
          config[k] !== undefined &&
          !(
            Number.isInteger(config[k]) &&
            config[k] >= 0
          )
        ) {
          errors.push(
            `${k} must be an integer`
          );
        }
      }

      break;

    case "animation":
      if (
        config.markerId !== undefined &&
        !(
          Number.isInteger(config.markerId) &&
          config.markerId >= 0
        )
      ) {
        errors.push(
          "markerId must be an integer"
        );
      }

      break;

    case "dynamic":
      validateDynamicConfig(
        config,
        errors
      );
      break;
  }

  return errors;
}

module.exports = {
  validateConfig,
};