import type { MapStyleElement } from "react-native-maps";

export const LIGHT_MAP_STYLE: MapStyleElement[] = [
  { elementType: "geometry", stylers: [{ color: "#f4f3ed" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#52615a" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#f8f7f2" }] },
  {
    featureType: "administrative",
    elementType: "geometry.stroke",
    stylers: [{ color: "#d7ddd5" }],
  },
  {
    featureType: "landscape.natural",
    elementType: "geometry",
    stylers: [{ color: "#eaf0e7" }],
  },
  {
    featureType: "poi",
    elementType: "geometry",
    stylers: [{ color: "#e4ecdf" }],
  },
  {
    featureType: "poi",
    elementType: "labels.text.fill",
    stylers: [{ color: "#718074" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#ffffff" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#e0e3dc" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#f2d9bd" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#e9c29c" }],
  },
  {
    featureType: "transit",
    elementType: "geometry",
    stylers: [{ color: "#e7e7df" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#d7e9e9" }],
  },
];

export const DARK_MAP_STYLE: MapStyleElement[] = [
  { elementType: "geometry", stylers: [{ color: "#19343d" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#d5dfdc" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#19343d" }] },
  {
    featureType: "administrative",
    elementType: "geometry.stroke",
    stylers: [{ color: "#38515a" }],
  },
  {
    featureType: "landscape.natural",
    elementType: "geometry",
    stylers: [{ color: "#203c3b" }],
  },
  {
    featureType: "poi",
    elementType: "geometry",
    stylers: [{ color: "#25443d" }],
  },
  {
    featureType: "poi",
    elementType: "labels.text.fill",
    stylers: [{ color: "#b5c8be" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#344e56" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#1b3740" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#526461" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#263f46" }],
  },
  {
    featureType: "transit",
    elementType: "geometry",
    stylers: [{ color: "#31464a" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#142d39" }],
  },
];
