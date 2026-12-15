import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Copy, PencilLine, Reply } from 'lucide-react-native';
import BottomSheet from './BottomSheet.js';
import { useStyles, useTheme } from './theme.js';

export const reactionChoices = ['👍', '❤️', '😂', '😮', '🙏', '✅'];

export default function MessageActions({ message, canRespond, onReact, onReply, onCopy, onCorrect, onClose }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const respondable = Boolean(message?.reactable && canRespond);
  const actions = message ? [
    respondable && { key: 'reply', label: 'Reply', icon: Reply, run: onReply },
    message.text && { key: 'copy', label: 'Copy', icon: Copy, run: onCopy },
    message.text && message.direction === 'outbound' && canRespond && { key: 'correct', label: 'Correct and resend', icon: PencilLine, run: onCorrect },
  ].filter(Boolean) : [];

  return (
    <BottomSheet visible={Boolean(message)} onClose={onClose}>
      {message?.text && <Text style={local.preview} numberOfLines={3}>{message.text}</Text>}
      {respondable && (
        <View style={local.reactions}>
          {reactionChoices.map((emoji) => {
            const chosen = message.staffReaction === emoji;
            return (
              <Pressable key={emoji} accessibilityRole="button" accessibilityState={{ selected: chosen }}
                accessibilityLabel={chosen ? `Remove ${emoji} reaction` : `React with ${emoji}`}
                onPress={() => onReact(chosen ? '' : emoji)}
                style={({ pressed }) => [local.emoji, chosen && local.emojiChosen, pressed && { opacity: 0.6 }]}>
                <Text style={local.emojiText}>{emoji}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {actions.map(({ key, label, icon: Icon, run }) => (
        <Pressable key={key} accessibilityRole="button" onPress={run}
          style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
          <View style={local.icon}><Icon size={19} color={colors.tealText} strokeWidth={2} /></View>
          <Text style={local.label}>{label}</Text>
        </Pressable>
      ))}
    </BottomSheet>
  );
}

const makeLocal = (colors) => ({
  preview: { color: colors.muted, fontSize: 13, lineHeight: 18, paddingHorizontal: 8, paddingBottom: 8 },
  reactions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, paddingBottom: 10 },
  emoji: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas },
  emojiChosen: { backgroundColor: colors.wash, borderWidth: 1.5, borderColor: colors.teal },
  emojiText: { fontSize: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 9, borderRadius: 12 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.ink, fontSize: 15, fontWeight: '600' },
});
