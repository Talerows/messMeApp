import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import type { BoardImage, ThemeMode } from './types';
import { SquarePlus, Shrink, PaintbrushVertical, ArrowLeft, LayersArrowUp } from 'lucide-react';

type ToolbarPalette = {
  button: string;
  label: string;
  toolbar: string;
};

type BoardToolbarProps = {
  palette: ToolbarPalette;
  canAddImages: boolean;
  onAddImages: () => void;
  onCenter: () => void;
  allGray: boolean;
  onToggleAllGray: () => void;
  selected: BoardImage | undefined;
  onToggleFlipX: () => void;
  onToggleFlipY: () => void;
  onToggleSelectedGray: () => void;
  onToggleAlwaysOnTop: () => void;
  onRemoveSelected: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onReturnToSelector: () => void;
};

export default function BoardToolbar(props: BoardToolbarProps) {
  const { palette, selected } = props;

  return (
    <View  
    style={[styles.toolbar,
      { backgroundColor: palette.toolbar }]}
    >
      <ScrollView
        horizontal
        style={styles.toolbarScroll}
        contentContainerStyle={styles.toolbarContent}
      >
        <Button
          icon={<SquarePlus size={22} color={palette.label} style={{ marginRight: 4 }}/>}
          label="Agregar"
          onPress={props.onAddImages}
          disabled={!props.canAddImages}
          palette={palette}
        />
        <Button 
          icon={<Shrink size={22} color={palette.label} style={{ marginRight: 4 }}/>}
          label="Centrar" onPress={props.onCenter} palette={palette} />
        <Button
          icon={<PaintbrushVertical size={22} color={palette.label} style={{ marginRight: 4 }} />}
          label="Todo en grises"
          active={props.allGray}
          onPress={props.onToggleAllGray}
          palette={palette}
        />
        {selected && (
          <>
            <Button
              label="Espejo ↔"
              active={selected.flipX}
              onPress={props.onToggleFlipX}
              palette={palette}
            />
            <Button
              label="Espejo ↕"
              active={selected.flipY}
              onPress={props.onToggleFlipY}
              palette={palette}
            />
            <Button
              label="Grises"
              active={selected.gray}
              onPress={props.onToggleSelectedGray}
              palette={palette}
            />
            <Button
              icon={<LayersArrowUp size={22} color={palette.label} style={{ marginRight: 4 }} />}
              label="Siempre encima"
              active={selected.alwaysOnTop}
              onPress={props.onToggleAlwaysOnTop}
              palette={palette}
            />
            <Button label="Borrar" onPress={props.onRemoveSelected} palette={palette} />
          </>
        )}
      </ScrollView>
      <View style={styles.themeControl}>
        <Button
          icon={<ArrowLeft size={20} color={palette.label} style={{ marginRight: 4 }} />}
          label="Tableros"
          onPress={props.onReturnToSelector}
          palette={palette}
        />
        <Text style={[styles.themeLabel, { color: palette.label }]}>Oscuro</Text>
        <Switch
          value={props.theme === 'dark'}
          onValueChange={props.onToggleTheme}
          trackColor={{
            false: '#d0d4d8',
            true: '#2563a8',
          }}
          thumbColor="#fff"
        />
      </View>
    </View>
  );
}

function Button(props: {
  icon?: React.ReactNode;
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  palette: ToolbarPalette;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      style={[
        styles.button,
        { backgroundColor: props.palette.button },
        props.active && styles.active,
        props.disabled && styles.disabled,
      ]}
    >
       {props.icon && ( props.icon )}
      <Text style={[styles.label, { color: props.palette.label }]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    paddingRight: 8,
    zIndex: 1,
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  toolbarScroll: { flex: 1 },
  toolbarContent: { padding: 8, gap: 8 },
  button: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#3a3a3a',
    flexDirection: 'row',
    alignItems: 'center'
  },
  active: { backgroundColor: '#2563a8' },
  disabled: { opacity: 0.4 },
  label: { color: '#fff' },
  themeControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeLabel: {
    fontSize: 14,
  }
});
