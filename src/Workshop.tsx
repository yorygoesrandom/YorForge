import "./workshop.css";

// The artboard is in native artwork pixels. The glove and electric driver
// share a rigid transform at the wrist so their grip never slides.
const grip =
  "M246 685L259 682Q264 671 273 679L363 680L386 674L395 661L459 655L466 644Q468 636 483 628Q503 585 523 582Q530 570 558 575L620 589Q657 594 696 642Q723 668 726 737Q731 776 684 801L646 808L624 801Q571 823 512 786L483 764L462 754Q442 748 450 714L398 714L382 702L363 696L270 697Q263 705 256 695L246 694Z";
const photo = "/yory-workshop.webp";
export function Workshop() {
  return (
    <div className="workshop">
      <img
        src={photo}
        width={1402}
        height={1122}
        fetchPriority="high"
        alt="Yory in a navy technician uniform and embroidered YorForge cap, fastening the graphics card with an electric screwdriver."
      />
      <svg viewBox="0 0 1402 1122" aria-hidden="true">
        <defs>
          <linearGradient id="lid-near" x1="0" x2="1" y1="0" y2=".12">
            <stop stopColor="#784132" />
            <stop offset=".34" stopColor="#b76d50" />
            <stop offset=".66" stopColor="#d48a62" />
            <stop offset="1" stopColor="#985135" />
          </linearGradient>
          <linearGradient id="lid-far" x1="0" x2="1" y1="0" y2=".18">
            <stop stopColor="#836cab" />
            <stop offset=".38" stopColor="#975446" />
            <stop offset="1" stopColor="#693226" />
          </linearGradient>
          <clipPath id="glove">
            <path d={grip} />
          </clipPath>
          <linearGradient id="bracket" x2="0" y2="1">
            <stop stopColor="#393052" />
            <stop offset=".48" stopColor="#13132a" />
            <stop offset="1" stopColor="#070818" />
          </linearGradient>
          <radialGradient id="lamp">
            <stop stopColor="#edffff" stopOpacity=".96" />
            <stop offset=".18" stopColor="#91eaff" stopOpacity=".68" />
            <stop offset="1" stopColor="#558eff" stopOpacity="0" />
          </radialGradient>
          <pattern id="ribs" width="5" height="8" patternUnits="userSpaceOnUse">
            <path d="M0 2H5" stroke="#c9dcff" strokeWidth="1.7" />
          </pattern>
          <clipPath id="chuck">
            <rect x="402" y="663" width="43" height="48" rx="5" />
          </clipPath>
        </defs>
        <path
          d={grip}
          fill="none"
          stroke="#110f20"
          strokeWidth="8"
          strokeLinejoin="round"
        />
        <g clipPath="url(#glove)">
          <path d={grip} fill="url(#bracket)" />
          <path
            d="M294 674H521L541 646H589M359 709H506L525 691H563"
            fill="none"
            stroke="#49405c"
            strokeWidth="5"
          />
          <path d="M450 746H588M450 609H565" stroke="#7154d8" strokeWidth="7" />
          <path d="M590 554H730V820H592Z" fill="#120f21" />
          <path d="M619 816Q646 705 720 721L742 820" fill="#864c41" />
        </g>
        <circle
          cx="244"
          cy="690"
          r="10"
          fill="#17101c"
          stroke="#8e8189"
          strokeWidth="3"
        />
        <path d="M238 690h12m-6 -6v12" stroke="#968590" strokeWidth="2" />
        <circle
          className="driver-light"
          cx="244"
          cy="690"
          r="77"
          fill="url(#lamp)"
        />
        <g className="grip">
          <image
            href={photo}
            width="1402"
            height="1122"
            clipPath="url(#glove)"
          />
          <g clipPath="url(#chuck)">
            <rect
              className="spin-bit"
              x="401"
              y="560"
              width="45"
              height="160"
              fill="url(#ribs)"
            />
          </g>
          <circle
            className="driver-light"
            cx="382"
            cy="686"
            r="36"
            fill="url(#lamp)"
          />
        </g>
        {[338, 570, 806].map((y, i) => (
          <ellipse
            key={y}
            cx="89"
            cy={y}
            rx="66"
            ry="109"
            className="fan-glow"
            fill="url(#lamp)"
            style={{ animationDelay: i * 0.24 + "s" }}
          />
        ))}
        <g
          className="blink"
          strokeLinecap="round"
          strokeWidth="4"
          stroke="#381c1b"
        >
          <path className="lid-far" fill="url(#lid-far)" />
          <path className="lid-near" fill="url(#lid-near)" />
        </g>
      </svg>
    </div>
  );
}
