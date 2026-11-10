import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts } from '../theme';
import { TERMS_TEXT } from '../data/terms';
import { BackChevronIcon } from '../components/Icons';

type Props = NativeStackScreenProps<RootStackParamList, 'TermsView'>;

/** The same terms the customer accepted at sign-up, readable any time from Account. */
export default function TermsViewScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}><BackChevronIcon size={19} /></Pressable>
        <Text style={styles.headerTitle}>Terms & conditions</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.body}>{TERMS_TEXT}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  headerTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
  scroll: { padding: 18, paddingBottom: 28 },
  body: { fontSize: 13.5, lineHeight: 21, color: colors.bodyMuted },
});
