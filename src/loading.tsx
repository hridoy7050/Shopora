import { useEffect, useState } from "react";

const LOADING_DURATION_MS = 1000;

const Loading = () => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      const nextProgress = Math.min(
        100,
        Math.floor(((Date.now() - startedAt) / LOADING_DURATION_MS) * 100),
      );

      setProgress(nextProgress);
      if (nextProgress === 100) window.clearInterval(intervalId);
    }, 40);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <main
      className="shopora-loading fixed inset-0 z-[9999] flex h-[100dvh] w-screen items-center justify-center bg-white"
      aria-label="Loading Shopora"
    >
      <div className="w-72 max-w-[calc(100vw-3rem)] sm:w-80">
        <h1 className="shopora-wordmark font-montserrat" data-text="SHOPORA">
          SHOPORA
        </h1>

        <div className="mt-7">
          <div className="mb-2 flex items-center justify-between font-montserrat text-[10px] font-semibold tracking-[0.18em] text-gray-500">
            <span>LOADING</span>
            <span aria-label={`${progress} percent`}>{progress}%</span>
          </div>
          <div
            className="h-[3px] overflow-hidden rounded-full bg-gray-100"
            role="progressbar"
            aria-label="Loading progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className="shopora-progress h-full rounded-full bg-[#00503a]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      <style>{`
        .shopora-wordmark {
          position: relative;
          width: 100%;
          color: #10251e;
          font-size: clamp(2rem, 9vw, 2.75rem);
          font-weight: 800;
          letter-spacing: 0.2em;
          line-height: 1;
          text-align: center;
          text-indent: 0.2em;
        }

        .shopora-wordmark::after {
          position: absolute;
          inset: 0;
          overflow: hidden;
          background: linear-gradient(
            105deg,
            transparent 43%,
            rgba(255, 255, 255, 0.22) 47%,
            rgba(255, 255, 255, 0.95) 50%,
            rgba(255, 255, 255, 0.22) 53%,
            transparent 57%
          );
          background-position: 150% 0;
          background-size: 250% 100%;
          animation: shopora-shine 3.2s ease-in-out infinite;
          content: attr(data-text);
          color: transparent;
          pointer-events: none;
          -webkit-background-clip: text;
          background-clip: text;
        }

        .shopora-progress {
          transition: width 100ms linear;
        }

        @keyframes shopora-shine {
          from {
            background-position: 150% 0;
          }
          to {
            background-position: -50% 0;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .shopora-wordmark::after {
            animation: none;
          }

          .shopora-progress {
            transition: none;
          }
        }
      `}</style>
    </main>
  );
};

export default Loading;
