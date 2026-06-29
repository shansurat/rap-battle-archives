import { ImageResponse } from "next/og";

export const runtime = "edge";

export const alt = "Rap Battle Archives";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#000000",
        }}
      >
        {/* Render the RBA SVG directly */}
        <svg 
          width="800" 
          height="290" 
          viewBox="0 0 1729 626" 
          fill="none" 
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M100 525.123V100H286.698C413.343 100 472.206 151.134 472.206 243.293V245.672C472.206 301.562 447.828 334.858 409.775 355.669L497.178 525.123H332.48L266.482 390.154H257.563V525.123H100ZM257.563 290.86H275.401C306.319 290.86 319.994 278.373 319.994 253.401V251.023C319.994 227.834 306.319 217.727 276.59 217.727H257.563V290.86Z" fill="white"/>
          <path d="M536.063 525.123V100H757.84C869.621 100 904.701 154.701 904.701 211.781V214.159C904.701 266.482 875.567 296.211 828.595 306.319C875.567 312.859 913.62 343.777 913.62 404.424V406.802C913.62 481.125 867.243 525.123 751.3 525.123H536.063ZM690.059 260.536H720.977C745.949 260.536 756.057 252.212 756.057 233.186V230.807C756.057 211.781 746.543 201.673 720.977 201.673H690.059V260.536ZM690.059 422.856H718.598C745.354 422.856 757.84 409.775 757.84 388.37V385.992C757.84 364.587 746.543 352.101 716.815 352.101H690.059V422.856Z" fill="white"/>
          <path d="M917.912 525.123L1048.72 100H1252.66L1382.87 525.123H1214.01L1199.74 468.639H1079.64L1065.37 525.123H917.912ZM1140.28 227.24L1105.8 362.804H1173.58L1140.28 227.24Z" fill="white"/>
          <rect x="1454.87" y="225.562" width="174" height="174" fill="white"/>
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
