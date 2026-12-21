import React from "react";

export default function DynamicRenderer({
  component,
  onActions,
  state = {},
}) {
  if (!component) {
    return null;
  }

  const style = component.style || {};

  const renderChildren = () => {
    if (!Array.isArray(component.children)) {
      return null;
    }

    return component.children.map((child, index) => (
      <DynamicRenderer
        key={child.id || `${child.type}-${index}`}
        component={child}
        onActions={onActions}
        state={state}
      />
    ));
  };

  switch (component.type) {
    // =========================================================
    // SCREEN
    // =========================================================
    case "screen":
      return (
        <div
          style={{
            width: "100%",
            height: "100%",
            minHeight: 0,
            minWidth: 0,
            boxSizing: "border-box",
            overflow: "hidden",
            ...style,
          }}
        >
          {renderChildren()}
        </div>
      );

    // =========================================================
    // CONTAINER
    // =========================================================
    case "container":
      return (
        <div
          style={{
            width: "100%",
            minWidth: 0,
            minHeight: 0,
            boxSizing: "border-box",
            ...style,
          }}
        >
          {renderChildren()}
        </div>
      );

    // =========================================================
    // COLUMN
    // =========================================================
    case "column":
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
            minHeight: 0,
            boxSizing: "border-box",
            ...style,
          }}
        >
          {renderChildren()}
        </div>
      );

    // =========================================================
    // ROW
    // =========================================================
    case "row":
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            minWidth: 0,
            minHeight: 0,
            boxSizing: "border-box",
            ...style,
          }}
        >
          {renderChildren()}
        </div>
      );

    // =========================================================
    // TEXT
    // =========================================================
    case "text":
      return (
        <div
          style={{
            boxSizing: "border-box",
            ...style,
          }}
        >
          {component.text}
        </div>
      );

    // =========================================================
    // BUTTON
    // =========================================================
    case "button": {
      const hasSelection =
        Boolean(component.selectedKey) &&
        component.selectedValue !== undefined;

      /*
       * MULTI-SELECT SUPPORT
       *
       * If state[selectedKey] is an array:
       *
       * selectedOptions = [
       *   "HEADACHE",
       *   "MILD"
       * ]
       *
       * then:
       *
       * HEADACHE -> selected
       * MILD     -> selected
       * SEVERE   -> not selected
       */
      let selected = false;

      if (hasSelection) {
        const selectedValue = state[component.selectedKey];

        if (Array.isArray(selectedValue)) {
          selected = selectedValue.includes(
            component.selectedValue
          );
        } else {
          // Keep backwards compatibility with
          // normal single-value selections.
          selected =
            selectedValue === component.selectedValue;
        }
      }

      const selectedStyle = selected
        ? component.selectedStyle || {}
        : {};

      const handleClick = () => {
        /*
         * NEW MULTI-SELECT BEHAVIOUR
         *
         * If the component contains:
         *
         * toggleKey
         * toggleValue
         *
         * then toggle that value inside the array.
         */
        if (
          component.toggleKey &&
          component.toggleValue !== undefined
        ) {
          onActions?.([
            {
              type: "toggle",
              key: component.toggleKey,
              value: component.toggleValue,
            },
          ]);

          return;
        }

        /*
         * Otherwise use the old action system.
         */
        onActions?.(component.actions || []);
      };

      return (
        <button
          type="button"
          style={{
            appearance: "none",
            WebkitAppearance: "none",

            width: "100%",
            minWidth: 0,

            display: "flex",
            alignItems: "center",

            boxSizing: "border-box",

            cursor: "pointer",

            fontFamily: "inherit",

            touchAction: "manipulation",

            WebkitTapHighlightColor: "transparent",

            ...style,
            ...selectedStyle,
          }}
          onClick={handleClick}
        >
          {hasSelection && (
            /*
             * Selection indicator.
             *
             * Visually this remains a circle,
             * matching your current questionnaire design.
             */
            <span
              role="checkbox"
              aria-checked={selected}
              style={{
                width: "20px",
                height: "20px",

                minWidth: "20px",
                minHeight: "20px",

                marginRight: "12px",

                borderRadius: "50%",

                border: "2px solid currentColor",

                boxSizing: "border-box",

                display: "flex",
                alignItems: "center",
                justifyContent: "center",

                flexShrink: 0,
              }}
            >
              {selected && (
                <span
                  aria-hidden="true"
                  style={{
                    width: "10px",
                    height: "10px",

                    borderRadius: "50%",

                    background: "currentColor",
                  }}
                />
              )}
            </span>
          )}

          <span
            style={{
              minWidth: 0,

              flex: 1,

              textAlign: "left",

              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {component.text}
          </span>
        </button>
      );
    }

    // =========================================================
    // PROGRESS
    // =========================================================
    case "progress":
      return (
        <progress
          value={component.value ?? 0}
          max={component.max ?? 100}
          style={{
            boxSizing: "border-box",
            ...style,
          }}
        />
      );

    // =========================================================
    // SPACER
    // =========================================================
    case "spacer":
      return (
        <div
          style={{
            width:
              component.width ??
              component.size ??
              0,

            height:
              component.height ??
              component.size ??
              0,

            flexShrink: 0,

            ...style,
          }}
        />
      );

    // =========================================================
    // UNKNOWN
    // =========================================================
    default:
      console.warn(
        `[DynamicRenderer] Unknown component type: ${component.type}`
      );

      return null;
  }
}