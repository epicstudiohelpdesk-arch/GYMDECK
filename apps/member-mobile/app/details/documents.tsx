/**
 * GymDeck Member Mobile — Document Vault Screen
 * Obsidian Command Shell + Warm Bone Encryption Banner + Lavender Document Cards
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  FileText,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react-native';
import { useDocuments, useGetDocumentSecureUrl } from '../../src/hooks';
import { MemberDocument } from '../../src/types';
import { MemberSubHeader } from '../../src/components/common/MemberChrome';
import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

export default function DocumentsScreen() {
  const insets = useSafeAreaInsets();
  const { data: documents, isLoading, refetch, isRefetching } = useDocuments();
  const getSecureUrlMutation = useGetDocumentSecureUrl();
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const handleOpenDocument = async (doc: MemberDocument) => {
    setOpeningDocId(doc.id);
    try {
      await getSecureUrlMutation.mutateAsync(doc.id);
      Alert.alert(
        'Authorized Document Access',
        `Secure viewing session generated for:\n"${doc.title}"\n\nAccess expires in 10 minutes.`,
        [{ text: 'Close', style: 'cancel' }],
      );
    } catch {
      Alert.alert('Error', 'Unable to retrieve document authorization from server.');
    } finally {
      setOpeningDocId(null);
    }
  };

  if (isLoading && !documents) {
    return (
      <View style={[styles.root, styles.center]}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={M_COLORS.lavenderInk} />
      </View>
    );
  }

  const docList = documents || [];

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <MemberSubHeader
        eyebrow="RECORDS"
        title="Document Vault"
        topInset={insets.top}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 20, 32) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={M_COLORS.lavenderInk}
          />
        }
      >
        <View style={styles.vaultNotice}>
          <ShieldCheck size={17} color={M_COLORS.mintDeep} />
          <Text style={styles.vaultNoticeText}>
            All membership contracts, tax invoices, and waivers are encrypted and authorized by your gym.
          </Text>
        </View>

        {docList.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyCircle}>
              <FileText size={28} color={M_COLORS.darkInk} />
            </View>
            <Text style={styles.emptyTitle}>No Documents Available</Text>
            <Text style={styles.emptyDesc}>
              You currently have no issued documents or agreements in your vault.
            </Text>
          </View>
        ) : (
          <View style={styles.docsList}>
            {docList.map((doc) => {
              const formattedDate = new Date(doc.createdAt).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });

              return (
                <View key={doc.id} style={styles.docCard}>
                  <View style={styles.docTopRow}>
                    <View style={styles.docIconPill}>
                      <FileText size={20} color={M_COLORS.darkInk} />
                    </View>

                    <View style={styles.docMainInfo}>
                      <Text style={styles.docTitle}>{doc.title}</Text>
                      <View style={styles.docMetaRow}>
                        <View style={styles.typeBadge}>
                          <Text style={styles.typeText}>{doc.documentType}</Text>
                        </View>
                        <Text style={styles.metaText}>
                          {doc.fileSizeText} · {formattedDate}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <TouchableOpacity
                    onPress={() => handleOpenDocument(doc)}
                    style={styles.viewBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`View document: ${doc.title}`}
                    activeOpacity={0.82}
                  >
                    <ExternalLink size={15} color={M_COLORS.darkInk} strokeWidth={2.3} />
                    <Text style={styles.viewBtnText}>
                      {openingDocId === doc.id ? 'Authorizing...' : 'View Secure File'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: M_COLORS.bg,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  vaultNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: M_COLORS.bone,
    borderRadius: 16,
    padding: 13,
    gap: 10,
    marginBottom: 16,
  },
  vaultNoticeText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: M_COLORS.boneInk,
    lineHeight: 17.5,
  },
  emptyCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.xl,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 28,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: M_COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  emptyDesc: {
    fontSize: 13.5,
    color: M_COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  docsList: {
    gap: 12,
  },
  docCard: {
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: M_RADII.lg,
    padding: 16,
    gap: 14,
  },
  docTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  docIconPill: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: M_COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docMainInfo: {
    flex: 1,
  },
  docTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  docMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  typeBadge: {
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  typeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: M_COLORS.lavenderInk,
  },
  metaText: {
    fontSize: 11.5,
    color: M_COLORS.textSecondary,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: M_COLORS.lime,
    borderRadius: M_RADII.pill,
    paddingVertical: 11,
  },
  viewBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
});
