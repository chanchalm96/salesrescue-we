/**
 * Services SalesRescue works with, each with a small mark in the brand's colour. Shopify and
 * Facebook use their icons from the simple-icons set (CC0). The couriers and wallets use logo
 * files supplied by the site owner (public/brands); WooCommerce keeps its initial.
 */
export type IntegrationMark = {
  name: string;
  color: string;
  path?: string;
  initials?: string;
  /** Logo file in /public/brands. "tile" logos are full square app icons; the rest sit on white. */
  logo?: string;
  tile?: boolean;
};

export const INTEGRATIONS: IntegrationMark[] = [
  { name: "WooCommerce", color: "#7F54B3", initials: "W" },
  { name: "Shopify", color: "#5E8E3E", path: "M15.337 23.979l7.216-1.561s-2.604-17.613-2.625-17.73c-.018-.116-.114-.192-.211-.192s-1.929-.136-1.929-.136-1.275-1.274-1.439-1.411c-.045-.037-.075-.057-.121-.074l-.914 21.104h.023zM11.71 11.305s-.81-.424-1.774-.424c-1.447 0-1.504.906-1.504 1.141 0 1.232 3.24 1.715 3.24 4.629 0 2.295-1.44 3.76-3.406 3.76-2.354 0-3.54-1.465-3.54-1.465l.646-2.086s1.245 1.066 2.28 1.066c.675 0 .975-.545.975-.932 0-1.619-2.654-1.694-2.654-4.359-.034-2.237 1.571-4.416 4.827-4.416 1.257 0 1.875.361 1.875.361l-.945 2.715-.02.01zM11.17.83c.136 0 .271.038.405.135-.984.465-2.064 1.639-2.508 3.992-.656.213-1.293.405-1.889.578C7.697 3.75 8.951.84 11.17.84V.83zm1.235 2.949v.135c-.754.232-1.583.484-2.394.736.466-1.777 1.333-2.645 2.085-2.971.193.501.309 1.176.309 2.1zm.539-2.234c.694.074 1.141.867 1.429 1.755-.349.114-.735.231-1.158.366v-.252c0-.752-.096-1.371-.271-1.871v.002zm2.992 1.289c-.02 0-.06.021-.078.021s-.289.075-.714.21c-.423-1.233-1.176-2.37-2.508-2.37h-.115C12.135.209 11.669 0 11.265 0 8.159 0 6.675 3.877 6.21 5.846c-1.194.365-2.063.636-2.16.674-.675.213-.694.232-.772.87-.075.462-1.83 14.063-1.83 14.063L15.009 24l.927-21.166z" },
  { name: "Facebook Page", color: "#0866FF", path: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z" },
  { name: "Steadfast", color: "#00A859", initials: "S", logo: "/brands/steadfast.png" },
  { name: "Pathao", color: "#E2231A", initials: "P", logo: "/brands/pathao.png" },
  { name: "RedX", color: "#E3262F", initials: "RX", logo: "/brands/redx.png", tile: true },
  { name: "Paperfly", color: "#1E4FA3", initials: "PF", logo: "/brands/paperfly.png" },
  { name: "Carrybee", color: "#F5B400", initials: "CB", logo: "/brands/carrybee.png", tile: true },
  { name: "bKash", color: "#E2136E", initials: "b", logo: "/brands/bkash.svg", tile: true },
  { name: "Nagad", color: "#F6921E", initials: "N", logo: "/brands/nagad.png" },
];
