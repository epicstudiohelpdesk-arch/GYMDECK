import React, { useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
  TouchableOpacity,
} from 'react-native';

const ROW_HEIGHT = 48;
const VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = ROW_HEIGHT * VISIBLE_ROWS;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const YEARS = Array.from({ length: 65 }, (_, i) => 1950 + i); // 1950..2014

function getDaysInMonth(monthIdx: number, year: number): number {
  return new Date(year, monthIdx + 1, 0).getDate();
}

interface WheelColumnProps<T extends string | number> {
  items: readonly T[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  width: number | string;
}

function WheelColumn<T extends string | number>({
  items,
  selectedIndex,
  onSelectIndex,
}: WheelColumnProps<T>) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const lastMountedRef = useRef(false);

  useEffect(() => {
    const offset = Math.max(0, selectedIndex) * ROW_HEIGHT;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: offset,
        animated: lastMountedRef.current,
      });
      lastMountedRef.current = true;
    }, 10);
    return () => clearTimeout(timer);
  }, [selectedIndex, items.length]);

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.max(0, Math.min(items.length - 1, Math.round(y / ROW_HEIGHT)));
    if (idx !== selectedIndex) {
      onSelectIndex(idx);
    }
  };

  return (
    <View style={styles.colWrap}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW_HEIGHT}
        decelerationRate="fast"
        bounces={false}
        nestedScrollEnabled
        onMomentumScrollEnd={handleMomentumEnd}
        onScrollEndDrag={(e) => {
          // Handle slow drag release without momentum
          const y = e.nativeEvent.contentOffset.y;
          const idx = Math.max(0, Math.min(items.length - 1, Math.round(y / ROW_HEIGHT)));
          if (Math.abs(y - idx * ROW_HEIGHT) < 4 && idx !== selectedIndex) {
            onSelectIndex(idx);
          }
        }}
        contentContainerStyle={{ paddingVertical: ROW_HEIGHT * 2 }}
      >
        {items.map((item, index) => {
          const dist = Math.abs(index - selectedIndex);
          const isSelected = dist === 0;
          const isNear = dist === 1;
          return (
            <TouchableOpacity
              key={`${String(item)}-${index}`}
              activeOpacity={0.7}
              onPress={() => {
                onSelectIndex(index);
                scrollRef.current?.scrollTo({ y: index * ROW_HEIGHT, animated: true });
              }}
              style={styles.wheelItem}
            >
              <Text
                style={[
                  styles.wheelText,
                  isSelected && styles.wheelTextSelected,
                  isNear && styles.wheelTextNear,
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

interface BirthdayStepProps {
  day: number;
  monthIndex: number; // 0-11
  year: number;
  onChange: (next: { day: number; monthIndex: number; year: number }) => void;
}

export const BirthdayStep: React.FC<BirthdayStepProps> = ({
  day,
  monthIndex,
  year,
  onChange,
}) => {
  const days = useMemo(() => {
    const count = getDaysInMonth(monthIndex, year);
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [monthIndex, year]);

  const clampedDayIndex = Math.max(0, Math.min(days.length - 1, day - 1));
  const yearIndex = Math.max(0, YEARS.indexOf(year));

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>What’s your Birthday?</Text>
        <Text style={styles.subtitle}>
          Your birthday helps us customize your experience based on your age
        </Text>
      </View>

      <View style={styles.pickerContainer}>
        {/* Centered raised white selection pill */}
        <View style={styles.selectionHighlight} pointerEvents="none" />

        <View style={styles.columnsRow}>
          <WheelColumn
            items={days}
            selectedIndex={clampedDayIndex}
            onSelectIndex={(idx) =>
              onChange({ day: days[idx] || 1, monthIndex, year })
            }
            width="30%"
          />
          <WheelColumn
            items={MONTHS}
            selectedIndex={monthIndex}
            onSelectIndex={(idx) => {
              const maxDay = getDaysInMonth(idx, year);
              onChange({ day: Math.min(day, maxDay), monthIndex: idx, year });
            }}
            width="34%"
          />
          <WheelColumn
            items={YEARS}
            selectedIndex={yearIndex}
            onSelectIndex={(idx) => {
              const nextYear = YEARS[idx] || 1998;
              const maxDay = getDaysInMonth(monthIndex, nextYear);
              onChange({ day: Math.min(day, maxDay), monthIndex, year: nextYear });
            }}
            width="36%"
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 18,
    paddingBottom: 24,
  },
  headerBlock: {
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111318',
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14.5,
    color: '#7A818E',
    textAlign: 'center',
    lineHeight: 21,
  },
  pickerContainer: {
    width: '100%',
    height: WHEEL_HEIGHT,
    justifyContent: 'center',
    position: 'relative',
    paddingHorizontal: 18,
    marginVertical: 20,
  },
  selectionHighlight: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: ROW_HEIGHT * 2,
    height: ROW_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  columnsRow: {
    flexDirection: 'row',
    height: WHEEL_HEIGHT,
    alignItems: 'center',
  },
  colWrap: {
    flex: 1,
    height: WHEEL_HEIGHT,
  },
  wheelItem: {
    height: ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelText: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#C5CAD3',
  },
  wheelTextNear: {
    fontSize: 16.5,
    fontWeight: '600',
    color: '#8D95A3',
  },
  wheelTextSelected: {
    fontSize: 19,
    fontWeight: '700',
    color: '#111318',
  },
});
