import {
  AnimatePresence,
  motion,
} from "motion/react";

import {
  useEffect,
  useState,
} from "react";

import { useOutletContext } from "react-router-dom";

import { VIEWS, QUESTIONNAIRE_VIEWS } from "../views";

export default function DisplayHome() {
  const {
    sequence,
    resetSequence,
    lastMessage,
  } = useOutletContext();

  const [currentPage, setCurrentPage] = useState(0);
  const [direction, setDirection] = useState(1);
  const [collectedAnswers, setCollectedAnswers] = useState({});

  /*
   * =========================================================
   * RESET PAGE WHEN SEQUENCE CHANGES
   * =========================================================
   */

  useEffect(() => {
    setCurrentPage(0);
    setDirection(1);
    setCollectedAnswers({});
  }, [sequence]);

  /*
   * =========================================================
   * QUESTIONNAIRE
   * =========================================================
   */

  const isQuestionnaire =
    lastMessage?.type === "QUESTION_ANSWER";

  /*
   * The scanner sends one QUESTION_ANSWER per click
   * ({ questionId, answer }). Collect them by questionId so a
   * later answer to the same question replaces the earlier one.
   */
  useEffect(() => {
    if (lastMessage?.type !== "QUESTION_ANSWER") return;
    if (Array.isArray(lastMessage.answers)) return;
    if (!lastMessage.questionId || !lastMessage.answer) return;

    setCollectedAnswers((previous) => ({
      ...previous,
      [lastMessage.questionId]: lastMessage.answer,
    }));
  }, [lastMessage]);

  if (isQuestionnaire) {
    // Merge the current message synchronously so the newest answer
    // shows immediately, without waiting for the effect above.
    const merged =
      lastMessage.questionId && lastMessage.answer
        ? {
            ...collectedAnswers,
            [lastMessage.questionId]: lastMessage.answer,
          }
        : collectedAnswers;

    const answers = Array.isArray(lastMessage.answers)
      ? lastMessage.answers
      : Object.keys(merged)
          .sort()
          .map((questionId) => merged[questionId]);

    // No key here: remounting would reset the current page.
    return (
      <QuestionnaireDisplay
        answers={answers}
        focusAnswer={lastMessage.answer}
      />
    );
  }

  /*
   * =========================================================
   * EXISTING SEQUENCE LOGIC
   * =========================================================
   */

  const pages = sequence
    ? VIEWS[sequence]
    : null;

  /*
   * =========================================================
   * HOME PAGE
   * =========================================================
   */

  if (!pages) {
    return (
      <div className="relative h-[100dvh] w-full overflow-hidden bg-white">
        <img
          src="/Mainpage.png"
          alt="Main page"
          className="h-full w-full object-cover"
          draggable={false}
        />
      </div>
    );
  }

  /*
   * =========================================================
   * PAGE NAVIGATION
   * =========================================================
   */

  const goToNextPage = () => {
    if (currentPage >= pages.length - 1) {
      return;
    }

    setDirection(1);

    setCurrentPage((page) =>
      Math.min(
        page + 1,
        pages.length - 1
      )
    );
  };

  const goToPreviousPage = () => {
    if (currentPage <= 0) {
      return;
    }

    setDirection(-1);

    setCurrentPage((page) =>
      Math.max(page - 1, 0)
    );
  };

  /*
   * =========================================================
   * SWIPE
   * =========================================================
   */

  const handleDragEnd = (
    _event,
    info
  ) => {
    const swipeDistance = info.offset.x;
    const swipeVelocity = info.velocity.x;

    // Swipe left
    if (
      swipeDistance < -80 ||
      swipeVelocity < -500
    ) {
      goToNextPage();
      return;
    }

    // Swipe right
    if (
      swipeDistance > 80 ||
      swipeVelocity > 500
    ) {
      goToPreviousPage();
    }
  };

  /*
   * =========================================================
   * CURRENT PAGE
   * =========================================================
   */

  const Page = pages[currentPage];

  /*
   * =========================================================
   * PAGE ANIMATION
   * =========================================================
   */

  const pageVariants = {
    enter: (direction) => ({
      x:
        direction > 0
          ? "100%"
          : "-100%",
      opacity: 1,
    }),

    center: {
      x: 0,
      opacity: 1,
    },

    exit: (direction) => ({
      x:
        direction > 0
          ? "-100%"
          : "100%",
      opacity: 1,
    }),
  };

  /*
   * =========================================================
   * EXISTING UI
   * =========================================================
   */

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-white">

      {/* HOME BUTTON */}

      <button
        type="button"
        onClick={resetSequence}
        className="
          absolute
          left-5
          top-5
          z-50
          flex
          h-12
          w-12
          items-center
          justify-center
          rounded-full
          bg-black/50
          text-2xl
          text-white
          shadow-lg
          backdrop-blur-sm
          transition
          active:scale-90
        "
        aria-label="Home"
      >
        🏠
      </button>

      {/* SWIPEABLE PAGES */}

      <AnimatePresence
        initial={false}
        custom={direction}
        mode="popLayout"
      >
        <motion.div
          key={`${sequence}-${currentPage}`}
          custom={direction}
          variants={pageVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{
            x: {
              type: "spring",
              stiffness: 300,
              damping: 30,
            },
            opacity: {
              duration: 0.15,
            },
          }}
          drag="x"
          dragConstraints={{
            left: 0,
            right: 0,
          }}
          dragElastic={0.15}
          onDragEnd={handleDragEnd}
          className="
            absolute
            inset-0
            h-full
            w-full
            touch-pan-y
          "
        >
          <Page />
        </motion.div>
      </AnimatePresence>

      {/* PAGE INDICATOR */}

      <div
        className="
          absolute
          bottom-5
          left-1/2
          z-50
          flex
          -translate-x-1/2
          items-center
          gap-2
          rounded-full
          bg-black/40
          px-3
          py-2
          backdrop-blur-sm
        "
      >
        {pages.map((_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => {
              setDirection(
                index > currentPage
                  ? 1
                  : -1
              );

              setCurrentPage(index);
            }}
            className={`
              h-2
              rounded-full
              transition-all
              duration-300
              ${
                index === currentPage
                  ? "w-6 bg-white"
                  : "w-2 bg-white/50"
              }
            `}
            aria-label={`Go to page ${
              index + 1
            }`}
          />
        ))}
      </div>
    </div>
  );
}


/* =========================================================
   QUESTIONNAIRE DISPLAY (SWIPE / DRAG / ARROWS / KEYBOARD)
   ========================================================= */

const questionnaireVariants = {
  enter: (direction) => ({
    x: direction > 0 ? "100%" : "-100%",
    opacity: 1,
  }),

  center: {
    x: 0,
    opacity: 1,
  },

  exit: (direction) => ({
    x: direction > 0 ? "-100%" : "100%",
    opacity: 1,
  }),
};

function QuestionnaireDisplay({ answers, focusAnswer }) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  const pages = (Array.isArray(answers) ? answers : [])
    .map((answer) => ({
      answer,
      Page: QUESTIONNAIRE_VIEWS[answer],
    }))
    .filter(({ Page }) => Boolean(Page));

  const pageCount = pages.length;
  const pagesKey = pages.map((page) => page.answer).join("|");
  const safeIndex = Math.min(index, Math.max(pageCount - 1, 0));

  const goTo = (next) => {
    const clamped = Math.max(0, Math.min(next, pageCount - 1));

    if (clamped === safeIndex) return;

    setDirection(clamped > safeIndex ? 1 : -1);
    setIndex(clamped);
  };

  // When the answers change, jump to the answer that just arrived
  // (or the last page if it can't be found).
  useEffect(() => {
    if (!pageCount) return;

    const target = focusAnswer
      ? pages.findIndex((page) => page.answer === focusAnswer)
      : -1;

    const next = target >= 0 ? target : pageCount - 1;

    setDirection(next > safeIndex ? 1 : -1);
    setIndex(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagesKey, focusAnswer]);

  // Keyboard arrows (useful when the display runs on a desktop).
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "ArrowRight") goTo(safeIndex + 1);
      if (event.key === "ArrowLeft") goTo(safeIndex - 1);
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeIndex, pageCount]);

  const handleDragEnd = (_event, info) => {
    const distance = info.offset.x;
    const velocity = info.velocity.x;

    if (distance < -80 || velocity < -500) {
      goTo(safeIndex + 1);
      return;
    }

    if (distance > 80 || velocity > 500) {
      goTo(safeIndex - 1);
    }
  };

  if (!pageCount) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-white">
        <div className="text-2xl text-gray-500">
          No selection
        </div>
      </div>
    );
  }

  const { answer, Page } = pages[safeIndex];
  const hasMultiple = pageCount > 1;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-white">
      <AnimatePresence
        initial={false}
        custom={direction}
        mode="popLayout"
      >
        <motion.div
          key={answer}
          custom={direction}
          variants={questionnaireVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{
            x: {
              type: "spring",
              stiffness: 300,
              damping: 30,
            },
            opacity: {
              duration: 0.15,
            },
          }}
          drag={hasMultiple ? "x" : false}
          dragConstraints={{
            left: 0,
            right: 0,
          }}
          dragElastic={0.15}
          onDragEnd={handleDragEnd}
          className="
            absolute
            inset-0
            h-full
            w-full
            touch-pan-y
          "
        >
          <Page />
        </motion.div>
      </AnimatePresence>

      {hasMultiple && (
        <>
          {/* PREVIOUS */}
          {safeIndex > 0 && (
            <button
              type="button"
              onClick={() => goTo(safeIndex - 1)}
              aria-label="Previous"
              className="
                absolute
                left-3
                top-1/2
                z-50
                flex
                h-12
                w-12
                -translate-y-1/2
                items-center
                justify-center
                rounded-full
                bg-black/40
                text-3xl
                text-white
                backdrop-blur-sm
                transition
                active:scale-90
              "
            >
              ‹
            </button>
          )}

          {/* NEXT */}
          {safeIndex < pageCount - 1 && (
            <button
              type="button"
              onClick={() => goTo(safeIndex + 1)}
              aria-label="Next"
              className="
                absolute
                right-3
                top-1/2
                z-50
                flex
                h-12
                w-12
                -translate-y-1/2
                items-center
                justify-center
                rounded-full
                bg-black/40
                text-3xl
                text-white
                backdrop-blur-sm
                transition
                active:scale-90
              "
            >
              ›
            </button>
          )}

          {/* PAGE INDICATOR */}
          <div
            className="
              absolute
              bottom-5
              left-1/2
              z-50
              flex
              -translate-x-1/2
              items-center
              gap-2
              rounded-full
              bg-black/40
              px-3
              py-2
              backdrop-blur-sm
            "
          >
            {pages.map((page, dotIndex) => (
              <button
                key={page.answer}
                type="button"
                onClick={() => goTo(dotIndex)}
                aria-label={`Go to page ${dotIndex + 1}`}
                className={`
                  h-2
                  rounded-full
                  transition-all
                  duration-300
                  ${
                    dotIndex === safeIndex
                      ? "w-6 bg-white"
                      : "w-2 bg-white/50"
                  }
                `}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* =========================================================
   RED UI
   ========================================================= */

function RedAnswerUI() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="
        flex
        h-[100dvh]
        w-full
        items-center
        justify-center
        bg-red-600
      "
    >
      <div className="text-center text-white">

        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{
            type: "spring",
            stiffness: 250,
            damping: 15,
          }}
          className="
            mx-auto
            flex
            h-40
            w-40
            items-center
            justify-center
            rounded-full
            bg-white
            text-7xl
            shadow-2xl
          "
        >
          🔴
        </motion.div>

        <h1 className="mt-10 text-7xl font-bold">
          RED
        </h1>

        <p className="mt-4 text-3xl opacity-90">
          You selected Red
        </p>

      </div>
    </motion.div>
  );
}


/* =========================================================
   BLUE UI
   ========================================================= */

function BlueAnswerUI() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="
        flex
        h-[100dvh]
        w-full
        items-center
        justify-center
        bg-blue-600
      "
    >
      <div className="text-center text-white">

        <motion.div
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{
            type: "spring",
            stiffness: 200,
            damping: 18,
          }}
          className="
            mx-auto
            flex
            h-40
            w-40
            items-center
            justify-center
            rounded-full
            bg-white
            text-7xl
            shadow-2xl
          "
        >
          🔵
        </motion.div>

        <h1 className="mt-10 text-7xl font-bold">
          BLUE
        </h1>

        <p className="mt-4 text-3xl opacity-90">
          You selected Blue
        </p>

      </div>
    </motion.div>
  );
}


/* =========================================================
   SMALL UI
   ========================================================= */

function SmallAnswerUI() {
  return (
    <div
      className="
        flex
        h-[100dvh]
        w-full
        items-center
        justify-center
        bg-white
      "
    >
      <div className="text-center">

        <motion.div
          initial={{
            scale: 0,
          }}
          animate={{
            scale: 1,
          }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 18,
          }}
          className="
            mx-auto
            h-32
            w-32
            rounded-2xl
            bg-purple-500
            shadow-xl
          "
        />

        <h1 className="mt-10 text-7xl font-bold text-gray-900">
          SMALL
        </h1>

        <p className="mt-4 text-3xl text-gray-500">
          You selected the small size
        </p>

      </div>
    </div>
  );
}


/* =========================================================
   LARGE UI
   ========================================================= */

function LargeAnswerUI() {
  return (
    <div
      className="
        flex
        h-[100dvh]
        w-full
        items-center
        justify-center
        bg-gray-100
      "
    >
      <div className="text-center">

        <motion.div
          initial={{
            scale: 0.3,
          }}
          animate={{
            scale: 1,
          }}
          transition={{
            type: "spring",
            stiffness: 180,
            damping: 16,
          }}
          className="
            mx-auto
            h-72
            w-72
            rounded-3xl
            bg-purple-600
            shadow-2xl
          "
        />

        <h1 className="mt-10 text-7xl font-bold text-gray-900">
          LARGE
        </h1>

        <p className="mt-4 text-3xl text-gray-500">
          You selected the large size
        </p>

      </div>
    </div>
  );
}


/* =========================================================
   EASY UI
   ========================================================= */

function EasyAnswerUI() {
  return (
    <motion.div
      initial={{
        opacity: 0,
        y: 30,
      }}
      animate={{
        opacity: 1,
        y: 0,
      }}
      className="
        flex
        h-[100dvh]
        w-full
        items-center
        justify-center
        bg-emerald-500
      "
    >
      <div className="text-center text-white">

        <motion.div
          initial={{
            rotate: -20,
          }}
          animate={{
            rotate: 0,
          }}
          transition={{
            type: "spring",
            stiffness: 200,
          }}
          className="
            mx-auto
            flex
            h-40
            w-40
            items-center
            justify-center
            rounded-full
            bg-white
            text-7xl
            shadow-2xl
          "
        >
          😊
        </motion.div>

        <h1 className="mt-10 text-7xl font-bold">
          EASY
        </h1>

        <p className="mt-4 text-3xl opacity-90">
          You selected Easy mode
        </p>

      </div>
    </motion.div>
  );
}


/* =========================================================
   HARD UI
   ========================================================= */

function HardAnswerUI() {
  return (
    <motion.div
      initial={{
        opacity: 0,
        scale: 1.1,
      }}
      animate={{
        opacity: 1,
        scale: 1,
      }}
      className="
        flex
        h-[100dvh]
        w-full
        items-center
        justify-center
        bg-gray-950
      "
    >
      <div className="text-center text-white">

        <motion.div
          animate={{
            rotate: [0, -5, 5, -5, 0],
          }}
          transition={{
            duration: 0.6,
          }}
          className="
            mx-auto
            flex
            h-40
            w-40
            items-center
            justify-center
            rounded-full
            bg-white
            text-7xl
            shadow-2xl
          "
        >
          🔥
        </motion.div>

        <h1 className="mt-10 text-7xl font-bold">
          HARD
        </h1>

        <p className="mt-4 text-3xl text-gray-300">
          You selected Hard mode
        </p>

      </div>
    </motion.div>
  );
}


/* =========================================================
   UNKNOWN ANSWER
   ========================================================= */

function UnknownAnswerUI({
  questionId,
  answer,
}) {
  return (
    <div
      className="
        flex
        h-[100dvh]
        w-full
        items-center
        justify-center
        bg-white
      "
    >
      <div className="text-center">

        <h1 className="text-5xl font-bold text-red-600">
          Unknown Answer
        </h1>

        <p className="mt-6 text-2xl text-gray-700">
          Question: {questionId}
        </p>

        <p className="mt-2 text-2xl text-gray-700">
          Answer: {answer}
        </p>

      </div>
    </div>
  );
}