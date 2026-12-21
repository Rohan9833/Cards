import {
  AnimatePresence,
  motion,
} from "motion/react";

import {
  useEffect,
  useState,
} from "react";

import { useOutletContext } from "react-router-dom";

import { ACTIONS } from "../action";
import { VIEWS } from "../views";

export default function DisplayHome() {
  const {
    rotation,
    resetRotation,
  } = useOutletContext();

  const [currentPage, setCurrentPage] = useState(0);

  const [direction, setDirection] = useState(1);

  // --------------------------------------------------
  // ROTATION → SEQUENCE
  // --------------------------------------------------

  const sequence = rotation
    ? ACTIONS[rotation]?.path
    : null;

  // --------------------------------------------------
  // SEQUENCE → PAGES
  // --------------------------------------------------

  const pages = sequence
    ? VIEWS[sequence]
    : null;

  // --------------------------------------------------
  // RESET PAGE WHEN ROTATION CHANGES
  // --------------------------------------------------

  useEffect(() => {
    setCurrentPage(0);
    setDirection(1);
  }, [rotation]);

  // --------------------------------------------------
  // HOME PAGE
  // --------------------------------------------------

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

  // --------------------------------------------------
  // PAGE NAVIGATION
  // --------------------------------------------------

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

  // --------------------------------------------------
  // SWIPE
  // --------------------------------------------------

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

  // --------------------------------------------------
  // CURRENT PAGE
  // --------------------------------------------------

  const Page = pages[currentPage];

  // --------------------------------------------------
  // PAGE ANIMATION
  // --------------------------------------------------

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

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-white">

      {/* ------------------------------------------------
          HOME BUTTON
      ------------------------------------------------ */}

      <button
        type="button"
        onClick={resetRotation}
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

      {/* ------------------------------------------------
          SWIPEABLE PAGES
      ------------------------------------------------ */}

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

      {/* ------------------------------------------------
          PAGE INDICATOR
      ------------------------------------------------ */}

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