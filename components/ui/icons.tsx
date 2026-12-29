import React from "react";
import {
  ActivityLogIcon, TextAlignLeftIcon, ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon,
  ArrowUpIcon, HeightIcon, ArrowTopRightIcon, CalendarIcon as RadixCalendarIcon,
  TextIcon, CheckIcon as RadixCheckIcon, CheckboxIcon, ChevronDownIcon as RadixChevronDownIcon,
  ChevronLeftIcon as RadixChevronLeftIcon, ChevronRightIcon as RadixChevronRightIcon,
  ChevronUpIcon as RadixChevronUpIcon, ClockIcon, CopyIcon, HobbyKnifeIcon, ExternalLinkIcon,
  EyeOpenIcon, FileTextIcon, LightningBoltIcon, GridIcon, DragHandleDots2Icon, InfoCircledIcon,
  GlobeIcon, LaptopIcon, ViewHorizontalIcon, DashboardIcon, LinkBreak2Icon, ListBulletIcon,
  UpdateIcon, ExitIcon, SewingPinIcon, SpeakerLoudIcon, MinusIcon as RadixMinusIcon, MoonIcon,
  DotsHorizontalIcon, PlayIcon as RadixPlayIcon, ViewVerticalIcon, PlusIcon, BoxIcon, ResetIcon, MagnifyingGlassIcon,
  GearIcon, LockClosedIcon, MixerHorizontalIcon, SquareIcon as RadixSquareIcon, PersonIcon, SunIcon,
  Crosshair2Icon, TrashIcon, StarFilledIcon, AvatarIcon, VideoIcon, Cross2Icon, ExclamationTriangleIcon,
  Pencil1Icon, MixIcon, LayersIcon, CounterClockwiseClockIcon, ReloadIcon, PauseIcon, SpeakerOffIcon,
  EyeClosedIcon, CornerBottomRightIcon,
  BarChartIcon, EnterFullScreenIcon, CircleIcon, ImageIcon, Link1Icon, BookmarkIcon, ArchiveIcon,
  UploadIcon, MagicWandIcon, TrackPreviousIcon, TrackNextIcon, BookmarkFilledIcon, DesktopIcon,
  DotsVerticalIcon, Pencil2Icon, DownloadIcon, BorderAllIcon, CheckCircledIcon, CrossCircledIcon,
  Share2Icon
} from "@radix-ui/react-icons";
import {
  LucideIcon as OriginalLucideIcon,
  LayoutGrid as LucideLayoutGrid,
} from "lucide-react";

export type LucideIcon = React.FC<React.SVGProps<SVGSVGElement> & { size?: number | string }>;

function createIcon(RadixIcon: React.ElementType): LucideIcon {
  return function IconWrapper({ size = 24, className, ...props }) {
    return <RadixIcon width={size} height={size} className={className} {...props} />;
  };
}

export const Activity = createIcon(ActivityLogIcon);
export const AlignLeft = createIcon(TextAlignLeftIcon);
export const AlertTriangle = createIcon(ExclamationTriangleIcon);
export const AlertCircle = createIcon(InfoCircledIcon);
export const AudioLines = createIcon(BarChartIcon);
export const ArrowDown = createIcon(ArrowDownIcon);
export const ArrowLeft = createIcon(ArrowLeftIcon);
export const ArrowRight = createIcon(ArrowRightIcon);
export const ArrowUp = createIcon(ArrowUpIcon);
export const ArrowUpDown = createIcon(HeightIcon);
export const ArrowUpRight = createIcon(ArrowTopRightIcon);
export const BrainCircuit = createIcon(LightningBoltIcon);
export const Calendar = createIcon(RadixCalendarIcon);
export const CalendarIcon = createIcon(RadixCalendarIcon);
export const Captions = createIcon(TextIcon);
export const Check = createIcon(RadixCheckIcon);
export const CheckIcon = createIcon(RadixCheckIcon);
export const CircleCheckIcon = createIcon(CheckCircledIcon);
export const CheckSquare = createIcon(CheckboxIcon);
export const ChevronDown = createIcon(RadixChevronDownIcon);
export const ChevronDownIcon = createIcon(RadixChevronDownIcon);
export const ChevronLeft = createIcon(RadixChevronLeftIcon);
export const ChevronLeftIcon = createIcon(RadixChevronLeftIcon);
export const ChevronRight = createIcon(RadixChevronRightIcon);
export const ChevronRightIcon = createIcon(RadixChevronRightIcon);
export const ChevronUpIcon = createIcon(RadixChevronUpIcon);
export const Circle = createIcon(CircleIcon);
export const Clock = createIcon(ClockIcon);
export const Cloud = createIcon(UploadIcon);
export const Copy = createIcon(CopyIcon);
export const Crown = createIcon(HobbyKnifeIcon);
export const Database = createIcon(ArchiveIcon);
export const Edit2 = createIcon(Pencil2Icon);
export const ExternalLink = createIcon(ExternalLinkIcon);
export const Eye = createIcon(EyeOpenIcon);
export const EyeOff = createIcon(EyeClosedIcon);
export const CornerDownRight = createIcon(CornerBottomRightIcon);
export const FileText = createIcon(FileTextIcon);
export const Flag = createIcon(BookmarkFilledIcon);
export const Flame = createIcon(LightningBoltIcon);
export const Gavel = createIcon(HobbyKnifeIcon);
export const Globe = createIcon(GlobeIcon);
export const Grid3x3 = createIcon(GridIcon);
export const GripVertical = createIcon(DragHandleDots2Icon);
export const GripVerticalIcon = createIcon(DragHandleDots2Icon);
export const Hash = createIcon(BorderAllIcon);
export const History = createIcon(CounterClockwiseClockIcon);
export const Image = createIcon(ImageIcon);
export const Info = createIcon(InfoCircledIcon);
export const InfoIcon = createIcon(InfoCircledIcon);
export const Languages = createIcon(GlobeIcon);
export const Laptop = createIcon(LaptopIcon);
export const Layers = createIcon(LayersIcon);
export const Layout = createIcon(ViewHorizontalIcon);
export const LayoutDashboard = createIcon(DashboardIcon);
export const LayoutGrid: LucideIcon = ({ size = 24, className, ...props }) => (
  <LucideLayoutGrid size={size} className={className} {...props} />
);
export const LayoutGridDenseSolid: LucideIcon = ({ size, className, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size ?? 13}
    height={size ?? 13}
    viewBox="0 0 13 13"
    fill="currentColor"
    className={className}
    {...props}
  >
    <rect x="0" y="0" width="3" height="3" />
    <rect x="5" y="0" width="3" height="3" />
    <rect x="10" y="0" width="3" height="3" />
    <rect x="0" y="5" width="3" height="3" />
    <rect x="5" y="5" width="3" height="3" />
    <rect x="10" y="5" width="3" height="3" />
    <rect x="0" y="10" width="3" height="3" />
    <rect x="5" y="10" width="3" height="3" />
    <rect x="10" y="10" width="3" height="3" />
  </svg>
);
export const LayoutGridSolid: LucideIcon = ({ size, className, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size ?? 12}
    height={size ?? 12}
    viewBox="0 0 12 12"
    fill="currentColor"
    className={className}
    {...props}
  >
    <rect x="0" y="0" width="5" height="5" />
    <rect x="7" y="0" width="5" height="5" />
    <rect x="0" y="7" width="5" height="5" />
    <rect x="7" y="7" width="5" height="5" />
  </svg>
);
export const LayoutGridHorizontal: LucideIcon = ({ size, className, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size ?? 14}
    height={size ?? 10}
    viewBox="0 0 14 10"
    fill="currentColor"
    className={className}
    {...props}
  >
    <rect x="0" y="0" width="6" height="4" />
    <rect x="8" y="0" width="6" height="4" />
    <rect x="0" y="6" width="6" height="4" />
    <rect x="8" y="6" width="6" height="4" />
  </svg>
);
export const LayoutGridVertical: LucideIcon = ({ size, className, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size ?? 12}
    height={size ?? 14}
    viewBox="0 0 12 14"
    fill="currentColor"
    className={className}
    {...props}
  >
    <rect x="0" y="0" width="5" height="6" />
    <rect x="7" y="0" width="5" height="6" />
    <rect x="0" y="8" width="5" height="6" />
    <rect x="7" y="8" width="5" height="6" />
  </svg>
);
export const Link = createIcon(Link1Icon);
export const Link2Off = createIcon(LinkBreak2Icon);
export const List = createIcon(ListBulletIcon);
export const ListChecks = createIcon(RadixCheckIcon);
export const ListTree = createIcon(ListBulletIcon);
export const Loader2 = createIcon(UpdateIcon);
export const Loader2Icon = createIcon(UpdateIcon);
export const LogOut = createIcon(ExitIcon);
export const Map = createIcon(GlobeIcon);
export const MapPin = createIcon(SewingPinIcon);
export const Maximize = createIcon(EnterFullScreenIcon);
export const Merge = createIcon(MixIcon);
export const Mic2 = createIcon(SpeakerLoudIcon);
export const Minus = createIcon(RadixMinusIcon);
export const MinusIcon = createIcon(RadixMinusIcon);
export const Moon = createIcon(MoonIcon);
export const MoreHorizontal = createIcon(DotsHorizontalIcon);
export const MoreHorizontalIcon = createIcon(DotsHorizontalIcon);
export const MoreVertical = createIcon(DotsVerticalIcon);
export const Music = createIcon(RadixPlayIcon);
export const Network = createIcon(Share2Icon);
export const OctagonXIcon = createIcon(CrossCircledIcon);
export const PanelLeftIcon = createIcon(ViewVerticalIcon);
export const Pause = createIcon(PauseIcon);
export const Pencil = createIcon(Pencil1Icon);
export const Play = createIcon(RadixPlayIcon);
export const Plus = createIcon(PlusIcon);
export const RectangleVertical: LucideIcon = ({ size, className, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size ?? 11}
    height={size ?? 14}
    viewBox="0 0 11 14"
    fill="currentColor"
    className={className}
    {...props}
  >
    <rect x="0" y="0" width="11" height="14" />
  </svg>
);
export const RectangleHorizontal: LucideIcon = ({ size, className, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size ?? 14}
    height={size ?? 10}
    viewBox="0 0 14 10"
    fill="currentColor"
    className={className}
    {...props}
  >
    <rect x="0" y="0" width="14" height="10" />
  </svg>
);
export const ListSolid: LucideIcon = ({ size, className, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size ?? 14}
    height={size ?? 10}
    viewBox="0 0 14 10"
    fill="currentColor"
    className={className}
    {...props}
  >
    <rect x="0" y="0" width="14" height="2" />
    <rect x="0" y="4" width="14" height="2" />
    <rect x="0" y="8" width="14" height="2" />
  </svg>
);
export const ChartBarsSolid: LucideIcon = ({ size, className, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size ?? 13}
    height={size ?? 12}
    viewBox="0 0 13 12"
    fill="currentColor"
    className={className}
    {...props}
  >
    <rect x="0" y="6" width="3" height="6" />
    <rect x="5" y="1" width="3" height="11" />
    <rect x="10" y="4" width="3" height="8" />
  </svg>
);
export const ChartBarsDescSolid: LucideIcon = ({ size, className, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size ?? 13}
    height={size ?? 12}
    viewBox="0 0 13 12"
    fill="currentColor"
    className={className}
    {...props}
  >
    <rect x="0" y="1" width="3" height="11" />
    <rect x="5" y="4" width="3" height="8" />
    <rect x="10" y="8" width="3" height="4" />
  </svg>
);
export const RefreshCw = createIcon(ReloadIcon);
export const RotateCcw = createIcon(ResetIcon);
export const RotateCw = createIcon(ReloadIcon);
export const Save = createIcon(DownloadIcon);
export const Search = createIcon(MagnifyingGlassIcon);
export const SearchIcon = createIcon(MagnifyingGlassIcon);
export const Settings = createIcon(GearIcon);
export const Shield = createIcon(LockClosedIcon);
export const SkipBack = createIcon(TrackPreviousIcon);
export const SkipForward = createIcon(TrackNextIcon);
export const SlidersHorizontal = createIcon(MixerHorizontalIcon);
export const Sparkles = createIcon(MagicWandIcon);
export const Square = createIcon(RadixSquareIcon);
export const SquareIcon = createIcon(RadixSquareIcon);
export const SquarePlay = createIcon(RadixPlayIcon);
export const SquareUser = createIcon(PersonIcon);
export const Sun = createIcon(SunIcon);
export const Swords = ({ size = 24, solid = false, className, ...props }: React.SVGProps<SVGSVGElement> & { size?: number | string, solid?: boolean }) => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512 512" fill="currentColor" className={className} {...props}>
      {solid ? (
        <path d="M511.947 94.272c0-24.984-9.729-48.472-27.396-66.139C466.319 9.902 442.362.783 418.413.783c-19.212 0-38.41 5.877-54.671 17.606l130.57 130.57c11.451-15.821 17.635-34.777 17.635-54.687m-93.534 93.534c19.91 0 38.866-6.185 54.687-17.635L342.53 39.602c-26.352 36.534-23.113 87.951 9.745 120.809 17.666 17.666 41.155 27.395 66.138 27.395m-87.351-6.182c-13.41-13.409-23.081-29.162-29.024-45.95L60.06 394.843l57.782 57.783 259.107-241.92c-17.063-6.064-32.703-15.898-45.887-29.082m14.327 99.592-67.275 62.812 116.778 109.437 57.782-57.783zm77.532 187.383 44.786-44.787 42.56 42.56-44.786 44.787zM1.474 465.895l42.969-42.968 45.217 45.216-42.969 42.97zM148.152 18.389C131.892 6.661 112.69.783 93.481.783 69.529.783 45.577 9.9 27.343 28.134c-32.858 32.858-36.096 84.274-9.745 120.809zM93.481 187.806c24.984 0 48.472-9.729 66.139-27.396 32.858-32.858 36.096-84.275 9.745-120.809l-130.57 130.57c15.82 11.451 34.776 17.635 54.686 17.635m41.464 22.9 30.114 28.043 70.391-75.59-25.594-27.485c-5.943 16.788-15.614 32.54-29.024 45.95-13.183 13.184-28.823 23.018-45.887 29.082" />
      ) : (
        <path d="M461.317 371.257 357.302 259.559l39.404-36.693c1.241.041 2.482.069 3.723.069 28.558 0 57.115-10.871 78.855-32.611 43.48-43.481 43.48-114.23 0-157.711s-114.231-43.48-157.712 0c-22.685 22.686-33.527 52.793-32.541 82.578l-33.084 35.528-33.032-35.472c.042-1.256.07-2.515.07-3.778 0-29.788-11.6-57.793-32.664-78.856-43.48-43.481-114.23-43.481-157.711 0s-43.481 114.23 0 157.711c21.063 21.063 49.068 32.664 78.856 32.664 1.263 0 2.522-.029 3.778-.07l39.348 36.642L50.578 371.257l5.444 5.444L.003 432.718l79.175 79.175 56.018-56.018 5.444 5.444 115.308-107.377 115.307 107.377 5.444-5.444 56.018 56.018 79.174-79.175-56.018-56.018zm-60.888-341.27c20.872 0 41.752 7.948 57.643 23.838 28.159 28.16 31.349 71.956 9.611 103.684L354.387 44.214c13.823-9.471 29.925-14.227 46.042-14.227m-67.255 35.44L446.47 178.723c-31.728 21.738-75.523 18.549-103.685-9.612-28.159-28.16-31.348-71.956-9.611-103.684m-140.188 46.041c0 21.774-8.479 42.246-23.876 57.643s-35.868 23.876-57.643 23.876c-16.686 0-32.597-4.996-46.055-14.251L178.734 65.413c9.256 13.459 14.252 29.37 14.252 46.055M53.824 53.826c15.895-15.894 36.765-23.838 57.643-23.838 16.112 0 32.219 4.757 46.041 14.227L44.212 157.51c-21.738-31.729-18.548-75.524 9.612-103.684m97.623 161.81c14.413-5.526 27.633-14.07 38.875-25.312s19.786-24.462 25.312-38.875l19.817 21.28-60.413 64.875zm144.864-64.241c5.421 14.199 13.838 27.506 25.262 38.929 11.423 11.423 24.73 19.841 38.929 25.262l-219.12 204.048-49.12-49.12zM79.179 469.467 42.43 432.718l34.805-34.805 36.749 36.749zm256.169-189.463 84.286 90.511-49.12 49.12-92.555-86.189zm134.117 152.714-36.748 36.749-34.805-34.805 36.749-36.749z" />
      )}
    </svg>
  );
};
export const Tag = createIcon(BookmarkIcon);
export const Trash2 = createIcon(TrashIcon);
export const TriangleAlertIcon = createIcon(ExclamationTriangleIcon);
export const Trophy = ({ size = 24, solid = false, className, ...props }: React.SVGProps<SVGSVGElement> & { size?: number | string, solid?: boolean }) => {
  if (solid) {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512 512" fill="currentColor" className={className} {...props}>
        <path d="M361 512H151V390h210zM481 60v40.84c0 55.269-32.876 106.175-85.13 128.25 7.75-13.2 13.68-28.54 17.81-46.21 23.01-20.27 37.32-49.94 37.32-82.04V90h-30V60zM116.16 229.12C65.53 207.76 31 157.49 31 100.84V60h60v30H61v10.84c0 32.29 14.3 61.93 37.35 82.16 4.14 17.63 10.07 32.95 17.81 46.12M421 0v30h-15c-8.27 0-15 6.73-15 15v65.12c0 106.39-37.77 128.2-65.34 144.12-16.93 9.77-24.66 14.24-24.66 35.88 0 21.89 7.55 69.88 30 69.88H181c22.45 0 30-47.99 30-69.88 0-21.71-7.73-26.17-24.67-35.94C158.76 238.28 121 216.5 121 110.12V45c0-8.27-6.73-15-15-15H91V0z" />
      </svg>
    );
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 682.667 682.667" className={className} {...props}>
      <defs>
        <clipPath id="trophy-clip" clipPathUnits="userSpaceOnUse">
          <path d="M0 512h512V0H0Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#trophy-clip)" transform="matrix(1.33333 0 0 -1.33333 0 682.667)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10">
        <path d="M346 137H166V15h180z" style={{ strokeWidth: 30, strokeLinecap: "butt", strokeLinejoin: "miter", strokeMiterlimit: 10, strokeDasharray: "none", strokeOpacity: 1 }} />
        <path d="M0 0h90v-25.843c0-59.449-41.782-109.138-97.582-121.306-18.202-3.97-35.986-10.823-52.105-20.164" style={{ strokeWidth: 30, strokeLinecap: "butt", strokeLinejoin: "miter", strokeMiterlimit: 10, strokeDasharray: "none", strokeOpacity: 1 }} transform="translate(376 437)" />
        <path d="M0 0c-14.395 8.328-30.283 14.377-46.586 17.659-56.775 11.427-99.552 61.577-99.552 121.713v25.843h90" style={{ strokeWidth: 30, strokeLinecap: "butt", strokeLinejoin: "miter", strokeMiterlimit: 10, strokeDasharray: "none", strokeOpacity: 1 }} transform="translate(192.138 271.785)" />
        <path d="M0 0c16.568 0 30-13.432 30-30v-65.125c0-163.905 90-104.781 90-180C120-300 111.826-360 75-360" style={{ strokeWidth: 30, strokeLinecap: "butt", strokeLinejoin: "miter", strokeMiterlimit: 10, strokeDasharray: "none", strokeOpacity: 1 }} transform="translate(106 497)" />
        <path d="M0 0c-36.761 0-45 60-45 84.875 0 75.086 90 16.127 90 180V330c0 16.568 13.432 30 30 30" style={{ strokeWidth: 30, strokeLinecap: "butt", strokeLinejoin: "miter", strokeMiterlimit: 10, strokeDasharray: "none", strokeOpacity: 1 }} transform="translate(331 137)" />
        <path d="M0 0h330" style={{ strokeWidth: 30, strokeLinecap: "butt", strokeLinejoin: "miter", strokeMiterlimit: 10, strokeDasharray: "none", strokeOpacity: 1 }} transform="translate(91 497)" />
      </g>
    </svg>
  );
};
export const Tv2 = createIcon(DesktopIcon);
export const Users = createIcon(AvatarIcon);
export const Video = createIcon(VideoIcon);
export const Volume2 = createIcon(SpeakerLoudIcon);
export const VolumeX = createIcon(SpeakerOffIcon);
export const X = createIcon(Cross2Icon);
export const XIcon = createIcon(Cross2Icon);

export type CustomIconProps = React.SVGProps<SVGSVGElement> & {
  size?: number | string;
  variant?: "filled" | "lineal" | "colored";
};

export const WinIcon = ({ size = 24, variant = "lineal", className, ...props }: CustomIconProps) => {
  if (variant === "filled") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512 512" fill="currentColor" className={className} {...props}>
        <path d="M508.355 279.434 512 241.6l-24.758-2.375c-5.334-.512-10.511-.471-15.463.085 25.631-9.341 42.555-35.204 39.417-63.476l-4.192-37.777-24.721 2.732a60.4 60.4 0 0 0-33.656 14.977c5.728-17.185 3.708-36.735-7.21-52.92l-21.268-31.53-9.962 6.692-1.017-9.161c-3.686-33.212-33.652-57.153-66.932-53.475l-24.721 2.732 4.192 37.777c3.307 29.796 27.77 52.115 56.798 53.737-8.754 18.622-7.776 41.231 4.571 59.535l13.635 20.214c-17.738-12.551-41.664-15.145-62.427-4.686l-22.204 11.185 17.162 33.931c15.088 29.83 51.55 41.806 81.441 26.749l22.204-11.185-17.162-33.931a60.6 60.6 0 0 0-8.543-12.653s22.236-15.182 24.251-16.969a60.1 60.1 0 0 0-2.739 25.775l4.193 37.777 24.402-2.697c-18.579 6.759-31.746 22.311-33.909 44.768l-5.858 43.794-36.579-7.583c-32.688-7.237-65.066 13.342-72.318 45.964l-5.387 24.233 27.715 6.136c-19.646 13.067-41.86 17.605-74.957 17.605-33.802 0-55.76-4.394-74.969-17.602l27.728-6.138-5.387-24.233c-7.251-32.622-39.629-53.2-72.318-45.964l-36.579 7.583-5.858-43.794c-2.163-22.457-15.331-38.009-33.909-44.768l24.402 2.697 4.193-37.777a60.1 60.1 0 0 0-2.739-25.775c2.015 1.786 24.251 16.969 24.251 16.969a60.6 60.6 0 0 0-8.543 12.653l-17.162 33.931 22.204 11.185c29.891 15.057 66.354 3.081 81.441-26.749l17.162-33.931-22.204-11.185c-20.762-10.459-44.689-7.864-62.427 4.686l13.635-20.214c12.347-18.304 13.324-40.913 4.571-59.535 29.028-1.622 53.491-23.941 56.798-53.737l4.192-37.777-24.721-2.732c-33.28-3.678-63.246 20.263-66.932 53.475l-1.017 9.161-9.962-6.692-21.268 31.53c-10.918 16.186-12.938 35.735-7.21 52.92a60.38 60.38 0 0 0-33.656-14.977l-24.721-2.732-4.192 37.777c-3.138 28.272 13.786 54.135 39.417 63.476-4.952-.556-10.129-.597-15.463-.085L0 241.6l3.645 37.834c3.204 33.262 33.028 59.421 66.358 56.223-32.945 5.965-54.807 37.453-48.83 70.331l6.799 37.398 29.056-5.261c30.414-5.507 51.505-40.14 45.987-70.492 5.481 15.76 18.45 30.432 35.954 34.805 17.515 19.069 35.301 30.993 57.325 37.754a108.8 108.8 0 0 0-23.834 25.4l-9.905 14.704L187.45 497l9.906-14.705c14.035-20.838 37.034-33.631 62.028-34.695 24.994 1.064 47.992 13.857 62.028 34.695L331.316 497l24.898-16.702-9.904-14.704a108.7 108.7 0 0 0-26.028-27.049c20.984-7.322 38.759-20.291 53.869-36.388 16.968-4.649 29.483-19.185 34.834-34.522-5.518 30.352 15.573 64.986 45.987 70.492l29.056 5.261 6.799-37.398c5.977-32.878-15.885-64.367-48.83-70.331 33.33 3.196 63.155-22.963 66.358-56.225"/>
      </svg>
    );
  }
  
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 514.733 514.733" className={className} {...props}>
      <g fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10">
        <path d="M108.835 359.052c33.668 45.407 87.663 74.837 148.532 74.837 59.696 0 112.78-28.307 146.562-72.23M62.512 405.065l-21.534 3.907-5.982-32.974c-5.259-28.989 13.977-56.752 42.966-62.011l21.534-3.907 5.982 32.974c5.259 28.989-13.978 56.752-42.966 62.011z"/>
        <path d="m77.779 312.411 21.785-2.094-3.207-33.358c-2.819-29.327-28.879-50.815-58.205-47.996l-21.785 2.094 3.207 33.358c2.819 29.326 28.878 50.815 58.205 47.996zm26.908-68.918-19.537-9.862 15.101-29.917c13.276-26.301 45.359-36.86 71.661-23.585l19.537 9.862-15.101 29.917c-13.277 26.302-45.36 36.861-71.661 23.585zm-.982 88.525-4.74-21.366 32.717-7.258c28.763-6.381 57.252 11.764 63.633 40.526l4.74 21.366-32.717 7.258c-28.763 6.381-57.252-11.763-63.633-40.526z"/>
        <path d="m64.223 231.964 21.752 2.409 3.689-33.308c3.243-29.283-17.866-55.65-47.149-58.893l-21.752-2.409-3.689 33.308c-3.243 29.282 17.866 55.65 47.149 58.893zM105.57 90.272l1.277-11.531c3.243-29.283 29.611-50.392 58.893-47.149L187.492 34l-3.689 33.308c-3.063 27.654-26.748 48.018-54.037 47.467"/>
        <path d="m115.275 185.511 10.717-15.31c17.029-24.327 11.113-57.854-13.215-74.883L94.22 82.328l-18.975 27.108c-8.817 12.596-11.483 27.658-8.627 41.619m385.603 254.01 21.534 3.907 5.982-32.974c5.259-28.989-13.977-56.752-42.966-62.011l-21.534-3.907-5.982 32.974c-5.259 28.989 13.978 56.752 42.966 62.011z"/>
        <path d="m436.954 312.411-21.785-2.094 3.207-33.358c2.819-29.327 28.879-50.815 58.205-47.996l21.785 2.094-3.207 33.358c-2.818 29.326-28.878 50.815-58.205 47.996zm-26.908-68.918 19.537-9.862-15.101-29.917c-13.276-26.301-45.359-36.86-71.661-23.585l-19.537 9.862 15.101 29.917c13.277 26.302 45.36 36.861 71.661 23.585zm.982 88.525 4.74-21.366-32.717-7.258c-28.763-6.381-57.252 11.764-63.633 40.526l-4.74 21.366 32.716 7.258c28.764 6.381 57.253-11.763 63.634-40.526z"/>
        <path d="m450.51 231.964-21.752 2.409-3.689-33.308c-3.243-29.283 17.866-55.65 47.149-58.893l21.752-2.409 3.689 33.308c3.243 29.282-17.866 55.65-47.149 58.893zM409.163 90.272l-1.277-11.531c-3.243-29.283-29.611-50.392-58.893-47.149L327.241 34l3.689 33.308c3.063 27.654 26.748 48.018 54.036 47.467"/>
        <path d="m399.458 185.511-10.717-15.31c-17.029-24.327-11.113-57.854 13.215-74.883l18.557-12.99 18.975 27.108c8.817 12.596 11.483 27.658 8.627 41.619M257.367 433.89a93.82 93.82 0 0 1 77.861 41.478l9.905 14.735"/>
        <path d="M264.135 433.89a93.82 93.82 0 0 0-77.861 41.478l-9.905 14.735"/>
      </g>
    </svg>
  );
};

export const LossIcon = ({ size = 24, variant = "lineal", className, ...props }: CustomIconProps) => {
  if (variant === "filled") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512.001 512.001" fill="currentColor" className={className} {...props}>
        <path d="M478.506 222.298c0-59.433-23.144-115.31-65.17-157.336C377.894 29.52 332.601 7.508 283.63 1.481l-25.529 32.477 37.216 38.917-46.569 41.605 60.418 60.419-21.223 21.223L256 164.176l-31.944 31.944-21.223-21.223 31.944-31.944-29.703-29.703 47.093-42.072-33.754-35.296L246.619 0C190.707 2.304 138.472 25.156 98.665 64.962c-42.026 42.026-65.17 97.902-65.17 157.336 0 28.071 5.148 55.379 15.31 81.251a113.2 113.2 0 0 0-3.418 27.645c0 58.868 45.107 107.398 102.575 112.839v67.968H185.3v-42.616h30.013v42.616h25.679v-42.616h30.014v42.616h25.679v-42.616h30.014v42.616h37.339v-67.968c57.468-5.44 102.575-53.971 102.575-112.839 0-9.355-1.148-18.629-3.417-27.645 10.161-25.872 15.31-53.18 15.31-81.251M158.734 392.959c-34.057 0-61.766-27.708-61.766-61.765s27.707-61.766 61.766-61.766 61.766 27.708 61.766 61.766-27.709 61.765-61.766 61.765m112.274 22.774h-30.014v-44.015h30.014zm82.26-22.774c-34.058 0-61.766-27.708-61.766-61.765s27.707-61.766 61.766-61.766 61.766 27.708 61.766 61.766-27.708 61.765-61.766 61.765"/>
      </svg>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512.001 512.001" fill="currentColor" className={className} {...props}>
      <path d="M158.774 269.526c-34.044 0-61.741 27.696-61.741 61.741 0 34.044 27.696 61.74 61.741 61.74s61.741-27.696 61.741-61.74c-.002-34.045-27.698-61.741-61.741-61.741m0 93.479c-17.501 0-31.739-14.238-31.739-31.738 0-17.502 14.238-31.739 31.739-31.739s31.739 14.238 31.739 31.739c-.001 17.501-14.239 31.738-31.739 31.738m194.453-93.479c-34.044 0-61.741 27.696-61.741 61.741 0 34.044 27.696 61.74 61.741 61.74s61.741-27.696 61.741-61.74c0-34.045-27.697-61.741-61.741-61.741m0 93.479c-17.501 0-31.739-14.238-31.739-31.738 0-17.502 14.238-31.739 31.739-31.739s31.739 14.238 31.739 31.739c.001 17.501-14.238 31.738-31.739 31.738"/>
      <path d="M478.416 222.415c0-59.409-23.135-115.263-65.144-157.272S315.41 0 256 0 140.738 23.135 98.729 65.144s-65.144 97.862-65.144 157.272c0 28.059 5.146 55.357 15.304 81.218a113.2 113.2 0 0 0-3.416 27.634c0 58.844 45.089 107.355 102.534 112.793v67.94h215.987V444.06c57.445-5.438 102.534-53.949 102.534-112.793 0-9.351-1.147-18.622-3.416-27.634 10.157-25.862 15.304-53.159 15.304-81.218m-45.475 84.665a83 83 0 0 1 3.584 24.187c0 45.931-37.368 83.299-83.299 83.299-1.085 0-2.263-.027-3.598-.084l-15.637-.663v68.18h-16.495V454.39h-30.001v27.609H271V454.39h-30.001v27.609h-16.495V454.39h-30.001v27.609h-16.495v-68.18l-15.637.663a84 84 0 0 1-3.598.084c-45.931 0-83.299-37.368-83.299-83.299a83 83 0 0 1 3.584-24.187l1.576-5.182-2.099-4.994c-9.92-23.605-14.951-48.666-14.951-74.488 0-100.735 77.815-183.626 176.489-191.75L220.695 55.32 249.9 85.86l-41.089 36.708 25.974 25.974-26.493 26.493 21.214 21.214 26.492-26.493 26.493 26.493 21.214-21.214-51.238-51.238 40.566-36.241-32.667-34.16 17.414-22.153c95.879 10.854 170.632 92.441 170.632 191.174 0 25.822-5.03 50.884-14.951 74.488l-2.099 4.994z"/>
      <path d="M241.001 371.777h30.001v43.997h-30.001z"/>
    </svg>
  );
};

export const PlayIcon = ({ size = 24, variant = "lineal", className, ...props }: CustomIconProps) => {
  if (variant === "filled") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 335 335" fill="currentColor" className={className} {...props}>
        <path d="M22.5 0v335l290-167.5z"/>
      </svg>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 386.972 386.972" fill="currentColor" className={className} {...props}>
      <path d="M25.99 0v386.972l334.991-193.486zm30 51.972 245.009 141.514L55.99 335z"/>
    </svg>
  );
};

export const AppStarIcon = ({ size = 24, variant = "lineal", className, ...props }: CustomIconProps) => {
  if (variant === "filled") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512 512" fill="currentColor" className={className} {...props}>
        <path d="m256 6.552-80.493 163.11L0 195.81l125.761 126.958-30.747 182.68L256 417.396l160.986 88.052-30.747-182.68L512 195.81l-175.507-26.148z"/>
      </svg>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 682.667 682.667" className={className} {...props}>
      <defs>
        <clipPath id="app-star-clip" clipPathUnits="userSpaceOnUse">
          <path d="M0 512h512V0H0Z"/>
        </clipPath>
      </defs>
      <g clipPath="url(#app-star-clip)" transform="matrix(1.33333 0 0 -1.33333 0 682.667)">
        <path d="m0 0 70.534-141.918L224.4-164.836 114.127-276.082 141.068-436.1 0-359l-141.068-77.1 26.941 160.018L-224.4-164.836l153.866 22.918z" transform="translate(256 471)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10" />
      </g>
    </svg>
  );
};


export const AppLiveIcon = ({ size = 24, variant = "lineal", className, ...props }: CustomIconProps) => {
  if (variant === "filled") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512 512" fill="currentColor" className={className} {...props}>
        <path d="M0 63.267V482h121v-60H90V136h91v30h-30v30h90v-30h-30v-30h90v30h-30v30h90v-30h-30v-30h91v286h-31v60h121V63.267L256 0zM60 422H30v-76h30zm0-106H30v-75h30zm0-105H30v-75h30zm392-75h30v75h-30zm0 105h30v75h-30zm0 105h30v76h-30z"/>
        <path d="M151 422h210v90H151z"/>
      </svg>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 682.667 682.667" className={className} {...props}>
      <defs>
        <clipPath id="app-live-clip1" clipPathUnits="userSpaceOnUse"><path d="M0 512h512V0H0Z"/></clipPath>
        <clipPath id="app-live-clip2" clipPathUnits="userSpaceOnUse"><path d="M0 512h512V0H0Z"/></clipPath>
        <clipPath id="app-live-clip3" clipPathUnits="userSpaceOnUse"><path d="M0 512h512V0H0Z"/></clipPath>
      </defs>
      <g clipPath="url(#app-live-clip1)" transform="matrix(1.33333 0 0 -1.33333 0 682.667)">
        <path d="m0 0-241 60.6L-482 0v-60H0Z" transform="translate(497 436)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      </g>
      <path d="M0 0v271" transform="matrix(1.33333 0 0 -1.33333 100 542.667)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      <path d="M0 0v-271" transform="matrix(1.33333 0 0 -1.33333 582.667 181.333)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      <g clipPath="url(#app-live-clip2)" transform="matrix(1.33333 0 0 -1.33333 0 682.667)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10">
        <path d="M0 0h482" transform="translate(15 105)"/>
        <path d="M0 0v-331h151" transform="translate(15 376)"/>
        <path d="M0 0h151v331" transform="translate(346 45)"/>
        <path d="M0 0h60" transform="translate(437 196)"/>
        <path d="M0 0h60" transform="translate(437 286)"/>
        <path d="M0 0h60" transform="translate(15 196)"/>
        <path d="M0 0h60" transform="translate(15 286)"/>
      </g>
      <path d="M0 0v-60" transform="matrix(1.33333 0 0 -1.33333 261.333 181.333)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      <path d="M0 0h90" transform="matrix(1.33333 0 0 -1.33333 201.333 261.333)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      <path d="M0 0v-60" transform="matrix(1.33333 0 0 -1.33333 421.333 181.333)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      <path d="M0 0h90" transform="matrix(1.33333 0 0 -1.33333 361.333 261.333)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      <g clipPath="url(#app-live-clip3)" transform="matrix(1.33333 0 0 -1.33333 0 682.667)">
        <path d="M0 0v-90h-180V0" transform="translate(346 105)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      </g>
    </svg>
  );
};

export const AppOnlineIcon = ({ size = 24, variant = "lineal", className, ...props }: CustomIconProps) => {
  if (variant === "filled") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512 512" fill="currentColor" className={className} {...props}>
        <path d="M0 30.945v330h512v-330zm208.574 244.629V116.317l152.212 79.628zM336 391.055c-19.555 0-36.228 12.541-42.42 30H0v30h293.58c6.192 17.459 22.865 30 42.42 30s36.228-12.541 42.42-30H512v-30H378.42c-6.192-17.458-22.865-30-42.42-30" />
      </svg>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 682.667 682.667" className={className} {...props}>
      <defs>
        <clipPath id="app-online-clip1" clipPathUnits="userSpaceOnUse"><path d="M0 512h512V0H0Z"/></clipPath>
        <clipPath id="app-online-clip2" clipPathUnits="userSpaceOnUse"><path d="M0 512h512V0H0Z"/></clipPath>
      </defs>
      <g clipPath="url(#app-online-clip1)" transform="matrix(1.33333 0 0 -1.33333 0 682.667)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10">
        <path d="M497 166.055H15v300h482z"/>
        <path d="M0 0h-146" transform="translate(512 75.945)"/>
        <path d="M0 0h-306" transform="translate(306 75.945)"/>
      </g>
      <path d="m0 0 104.853-54.853L0-109.706Z" transform="matrix(1.33333 0 0 -1.33333 298.098 188.123)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      <g clipPath="url(#app-online-clip2)" transform="matrix(1.33333 0 0 -1.33333 0 682.667)">
        <path d="M0 0c0-16.568-13.432-30-30-30S-60-16.568-60 0c0 16.569 13.432 30 30 30S0 16.569 0 0Z" transform="translate(366 75.945)" fill="none" stroke="currentColor" strokeWidth="30" strokeMiterlimit="10"/>
      </g>
    </svg>
  );
};

export const AppWatchlistIcon = ({ size = 24, variant = "lineal", className, ...props }: CustomIconProps) => {
  if (variant === "filled") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 455 455" fill="currentColor" className={className} {...props}>
        <path d="M372.5 57.5V0h-290v57.5c0 68.012 69.896 89.478 110 140.737 9.016 11.524 9.016 47.002 0 58.526-40.104 51.259-110 72.725-110 140.737V455h290v-57.5c0-68.012-69.896-89.478-110-140.737-9.016-11.524-9.016-47.002 0-58.526 40.104-51.259 110-72.725 110-140.737" />
      </svg>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 485 485" fill="currentColor" className={className} {...props}>
      <path d="M334.757 179.537C368.062 152.38 402.5 124.299 402.5 72.5V0h-320v72.5c0 51.799 34.438 79.88 67.743 107.037 16.084 13.115 32.717 26.677 45.442 42.942 1.12 1.459 3.576 8.527 3.576 20.021s-2.456 18.562-3.575 20.02c-12.727 16.267-29.359 29.828-45.443 42.943C116.938 332.62 82.5 360.701 82.5 412.5V485h320v-72.5c0-51.799-34.438-79.88-67.743-107.037-16.084-13.115-32.717-26.677-45.442-42.942-1.12-1.459-3.576-8.527-3.576-20.021s2.456-18.562 3.575-20.02c12.726-16.267 29.359-29.828 45.443-42.943m-69.07 101.468c14.794 18.91 32.749 33.55 50.112 47.708 30.425 24.809 56.701 46.234 56.701 83.786V455h-260v-42.5c0-37.552 26.276-58.978 56.701-83.786 17.363-14.158 35.318-28.798 50.112-47.708 13.233-16.914 13.233-60.097 0-77.011-14.794-18.91-32.749-33.55-50.112-47.708C138.776 131.478 112.5 110.052 112.5 72.5V30h260v42.5c0 37.552-26.276 58.978-56.701 83.786-17.363 14.158-35.318 28.798-50.112 47.708-13.234 16.914-13.234 60.098 0 77.011"/>
    </svg>
  );
};

export const AppHeartIcon = ({ size = 24, variant = "lineal", className, ...props }: CustomIconProps) => {
  if (variant === "filled") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512 512" fill="currentColor" className={className} {...props}>
        <path d="M511.812 167.164C508.179 89.995 448.439 29.1 377.056 28.529h-1.04c-65.963 0-102.73 48.413-120.016 81.095-17.285-32.681-54.052-81.095-120.015-81.095h-1.04C63.562 29.101 3.821 89.995.188 167.164c-4.468 94.63 71.035 158.132 183.814 254.225 19.526 16.641 40.298 34.336 62.125 53.439l9.873 8.643 9.873-8.642c21.826-19.102 42.598-36.797 62.125-53.439 112.779-96.095 188.282-159.596 183.814-254.226" />
      </svg>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 512 512" fill="currentColor" className={className} {...props}>
      <path d="M511.812 167.165c-1.702-36.088-16.232-70.306-40.914-96.353-25.567-26.981-59.251-41.993-94.847-42.272-34.009-.257-63.948 12.15-88.992 36.905-14.257 14.091-24.699 30.11-32.057 44.104-7.358-13.994-17.8-30.013-32.057-44.104-25.047-24.754-55.004-37.158-88.993-36.905-35.545.278-68.917 15.336-93.967 42.4C16.029 96.82 1.896 130.993.19 167.165c-4.464 94.635 70.036 158.12 182.806 254.216 19.824 16.893 40.324 34.362 62.129 53.441l9.877 8.643 9.877-8.643c23.121-20.23 44.813-38.641 65.789-56.445 111.743-94.839 185.564-157.493 181.144-251.212m-71.994 108.31c-29.97 36.353-73.478 73.279-128.562 120.03-18.057 15.325-36.642 31.099-56.253 48.129-18.29-15.892-35.664-30.698-52.55-45.087-55.77-47.524-99.819-85.061-130.02-121.835-30.986-37.731-44.024-71.079-42.276-108.133 2.89-61.271 48.585-109.605 104.029-110.039.271-.002.533-.003.803-.003 57.965 0 87.525 49.314 100.005 78.802 3.424 8.09 11.278 13.318 20.007 13.318s16.583-5.228 20.007-13.318c12.48-29.49 42.033-78.801 100.004-78.801l.803.003c55.624.435 103.188 49.799 106.029 110.039 1.726 36.578-11.235 69.545-42.026 106.895" />
    </svg>
  );
};

export const GoogleIcon = ({ size = 20, className, ...props }: React.SVGProps<SVGSVGElement> & { size?: number | string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    className={className}
    {...props}
  >
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

export type { OriginalLucideIcon };

