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
  DotsHorizontalIcon, PlayIcon, ViewVerticalIcon, PlusIcon, BoxIcon, ResetIcon, MagnifyingGlassIcon,
  GearIcon, LockClosedIcon, MixerHorizontalIcon, SquareIcon as RadixSquareIcon, PersonIcon, SunIcon,
  Crosshair2Icon, TrashIcon, StarFilledIcon, AvatarIcon, VideoIcon, Cross2Icon, ExclamationTriangleIcon,
  Pencil1Icon, MixIcon, LayersIcon, CounterClockwiseClockIcon, ReloadIcon, PauseIcon, SpeakerOffIcon,
  BarChartIcon, EnterFullScreenIcon, CircleIcon, ImageIcon, Link1Icon, BookmarkIcon, ArchiveIcon,
  UploadIcon, MagicWandIcon, TrackPreviousIcon, TrackNextIcon, BookmarkFilledIcon, DesktopIcon,
  DotsVerticalIcon, Pencil2Icon, DownloadIcon, BorderAllIcon, CheckCircledIcon, CrossCircledIcon,
  Share2Icon
} from "@radix-ui/react-icons";
import { LucideIcon as OriginalLucideIcon } from "lucide-react";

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
export const LayoutGrid = createIcon(GridIcon);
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
export const Music = createIcon(PlayIcon);
export const Network = createIcon(Share2Icon);
export const OctagonXIcon = createIcon(CrossCircledIcon);
export const PanelLeftIcon = createIcon(ViewVerticalIcon);
export const Pause = createIcon(PauseIcon);
export const Pencil = createIcon(Pencil1Icon);
export const Play = createIcon(PlayIcon);
export const Plus = createIcon(PlusIcon);
export const RectangleVertical = createIcon(BoxIcon);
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
export const SquarePlay = createIcon(PlayIcon);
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

export type { OriginalLucideIcon };
