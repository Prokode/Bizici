import React, { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ZoomablePhoto } from "@/components/ZoomablePhoto";
import { useColors } from "@/hooks/useColors";

/** One product, one swipeable slideshow; tapping opens its full zoom gallery. */
export function ProductGallery({ photos, label, height = 220, showThumbnails = false }: {
  photos: string[];
  label?: string;
  height?: number;
  showThumbnails?: boolean;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const photoKey = photos.join("\n");
  const thumbnailRailWidth = showThumbnails && photos.length > 1 ? 78 : 0;
  const photoWidth = Math.max(0, width - thumbnailRailWidth);
  useEffect(() => { setIndex(0); scroll.current?.scrollTo({ x: 0, animated: false }); }, [photoKey]);
  if (!photos.length) return null;
  return <View onLayout={event => {
    const next = event.nativeEvent.layout.width;
    if (next !== width) { setWidth(next); setIndex(0); scroll.current?.scrollTo({ x: 0, animated: false }); }
  }} style={{ width: "100%", height, overflow: "hidden", borderRadius: showThumbnails ? 0 : 12 }}>
    {width > 0 && <View style={[styles.galleryRow, { width, height }]}>
      <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        nestedScrollEnabled style={{ width: photoWidth, flexGrow: 0 }}
        onMomentumScrollEnd={event => setIndex(Math.max(0, Math.min(photos.length - 1,
          Math.round(event.nativeEvent.contentOffset.x / photoWidth))))}>
        {photos.map((uri, i) => <ZoomablePhoto key={`${uri}:${i}`} source={{ uri }} photos={photos}
          accessibilityLabel={label} resizeMode="cover" style={{ width: photoWidth, height }} />)}
      </ScrollView>
      {thumbnailRailWidth > 0 && <ScrollView
        style={[styles.thumbnailRail, { width: thumbnailRailWidth, height, backgroundColor: colors.background }]}
        contentContainerStyle={styles.thumbnailList}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        {photos.map((uri, i) => (
          <Pressable
            key={`${uri}:thumbnail:${i}`}
            accessibilityRole="button"
            accessibilityLabel={`${label ?? "Product"} ${i + 1} / ${photos.length}`}
            accessibilityState={{ selected: i === index }}
            testID={`product-gallery-thumbnail-${i}`}
            onPress={() => {
              setIndex(i);
              scroll.current?.scrollTo({ x: i * photoWidth, animated: true });
            }}
            style={[
              styles.thumbnail,
              { borderColor: i === index ? colors.primary : colors.border },
            ]}
          >
            <Image source={{ uri }} resizeMode="cover" style={styles.thumbnailImage} />
          </Pressable>
        ))}
      </ScrollView>}
    </View>}
    {photos.length > 1 && <View pointerEvents="none" style={[styles.counter, { backgroundColor: colors.background, right: thumbnailRailWidth + 8 }]}>
      <Text style={{ color: colors.foreground, fontSize: 12 }}>{index + 1} / {photos.length}</Text>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  galleryRow: { flexDirection: "row" },
  thumbnailRail: { flexGrow: 0 },
  thumbnailList: { alignItems: "center", gap: 7, paddingVertical: 8 },
  thumbnail: { width: 60, height: 70, overflow: "hidden", borderWidth: 2, borderRadius: 9 },
  thumbnailImage: { width: "100%", height: "100%" },
  counter: { position: "absolute", bottom: 8, right: 8, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 12 },
});
