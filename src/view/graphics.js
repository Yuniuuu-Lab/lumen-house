// Reusable artwork drawn entirely from geometric primitives in this project.
export function vignette(key) {
  const art = {
    soft: `<circle cx="84" cy="46" r="33" fill="#f9c473"/>
      <circle cx="84" cy="46" r="25" fill="#fff3ca"/>
      <path d="M-5 61Q19 45 36 51T77 55Q114 32 144 41V100H-5" fill="#db9658"/>
      <path d="M-2 60Q36 49 52 61T99 66Q130 46 154 62V104H-2" fill="#b96c42"/>
      <path d="M-3 75Q36 61 64 72T146 67V100H0" fill="#834836"/>
      <path d="M31 67Q43 50 43 19M42 37Q25 36 27 20Q42 21 42 37M40 48Q40 30 56 29Q56 42 40 48" stroke="#7b4a31" stroke-width="2" fill="#7b4a31"/>`,
    meal: `<path d="M48 81V39a35 35 0 0 1 70 0v43Z" fill="#d9c9a7"/>
      <path d="M67 77V38a20 20 0 1 1 40 0v39Z" fill="#f4e6cc"/>
      <path d="M77 0v25" stroke="#584e3a" stroke-width="2"/>
      <circle cx="77" cy="39" r="8" fill="#fff4cc"/>
      <path d="M54 38q22-36 46 0" fill="#936344"/>
      <path d="M38 87v-7a14 12 0 0 1 14-12h56a14 12 0 0 1 14 12v7" fill="#815a3f"/>
      <path d="M64 62h28q-14 13-28 0" fill="#b06a43"/><circle cx="75" cy="59" r="5" fill="#cd784f"/><circle cx="84" cy="58" r="6" fill="#e3a445"/>
      <path d="M37 68Q26 61 33 47h15q7 14-4 21" fill="#6c785c"/><path d="M40 50q-4-27 7-31M39 40Q29 39 26 29Q38 30 39 40m1-7q2-8 14-6-6 8-14 6" stroke="#67765f" stroke-width="2" fill="#67765f"/>`,
    focus: `<circle cx="91" cy="49" r="38" fill="#a6c4b5"/>
      <path d="M5 77q37-10 79-5t59-5v21H0" fill="#41736d"/>
      <path d="M89 71h24l-4-31L95 22 76 27" stroke="#224e50" stroke-width="4" fill="none"/>
      <path d="M58 38 39 70h42L69 38" fill="#f4e5ad"/><circle cx="64" cy="41" r="7" fill="#ffedb1"/>
      <path d="M45 34q28-32 38 10" fill="#215754"/>
      <path d="M33 64h53v8H33Z" fill="#d08b5d"/><path d="M38 60h39v5H38Z" fill="#fff0cf"/>
      <path d="M47 56h36v5H47Z" fill="#315e5a"/>`,
  };
  return `<svg class="scene-art" aria-hidden="true" viewBox="0 0 132 85" preserveAspectRatio="xMaxYMax meet">${art[key]}</svg>`;
}

// Compact fallback for devices that cannot create a WebGL2 context.
export const flat = `<svg class="flat" viewBox="0 0 1060 875" preserveAspectRatio="xMidYMid meet" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
  <g transform="translate(10 10)" fill="#e4cbb1" stroke="#526d68" stroke-width="11">
    <path d="M36 717h551v132H36Z" fill="#d6c0a5"/>
    <path d="M0 0h1040v720H0Z" fill="#e6cfb6"/>
    <path d="M4 5h540v328H4" stroke="none" fill="#f6ecdb"/>
    <path d="M546 4v331h42m80 0h105m89 0h176M760 3v332M600 425v290" fill="none"/>
    <g stroke="#a69174" stroke-width="4" fill="#f7f1e7">
      <rect x="154" y="395" width="352" height="247" rx="5" fill="#f4eadd"/>
      <path d="M122 391v-40h277v89H213v92h-91Z" fill="#fdf7ea"/>
      <circle cx="278" cy="527" r="52"/><circle cx="339" cy="545" r="32" fill="#a87c56"/>
      <rect x="17" y="383" width="32" height="214" rx="4"/>
      <rect x="28" y="14" width="487" height="66" fill="#fff9e8"/><path d="M429 111h80v187h-80Z"/>
      <circle cx="221" cy="211" r="82" fill="#fbecd4"/>
      <rect x="663" y="388" width="304" height="237" fill="#f6e8da"/>
      <path d="M712 365h222v210H712Z" fill="#fbf7f0"/><path d="M712 495h222v62H712Z" fill="#b0b9a1"/>
      <path d="M794 44h215v196h-60V120H794Z" fill="#997155"/>
      <path d="M557 13h189v144H557Z" fill="#d7e3df"/>
      <circle cx="675" cy="236" r="46"/>
      <circle cx="295" cy="787" r="37"/><circle cx="109" cy="791" r="34" fill="#7e9466"/>
    </g>
    <path d="M112 720h350m290 0h240M828 0h134" fill="none" stroke="#f6fcfd" stroke-width="6"/>
  </g>
</svg>`;
