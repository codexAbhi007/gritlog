import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { exportFullBackup } from '../storage/backupService';
import { fonts, radius, spacing } from '../theme/tokens';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  exportStatus: string | null;
  exporting: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    exportStatus: null,
    exporting: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Log diagnostics to dev console; no telemetry sent off-device
    console.error('[gritlog] Uncaught UI error:', error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      exportStatus: null,
      exporting: false,
    });
  };

  private handleExportBackup = async () => {
    if (this.state.exporting) return;
    this.setState({ exporting: true, exportStatus: null });
    try {
      await exportFullBackup();
      this.setState({
        exporting: false,
        exportStatus: 'Backup exported successfully.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Backup export failed.';
      this.setState({
        exporting: false,
        exportStatus: msg,
      });
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.root}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>SAFE RECOVERY</Text>
          </View>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.sub}>
            Your local SQLite database is untouched. Try reloading the screen or export a backup
            first for peace of mind.
          </Text>

          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{this.state.errorMessage}</Text>
          </View>

          {this.state.exportStatus ? (
            <Text style={styles.statusText}>{this.state.exportStatus}</Text>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={this.handleRetry}
              style={styles.primaryBtn}
              accessibilityRole="button"
              accessibilityLabel="Reload app"
            >
              <Text style={styles.primaryText}>Try Again</Text>
            </Pressable>

            <Pressable
              onPress={() => void this.handleExportBackup()}
              disabled={this.state.exporting}
              style={styles.secondaryBtn}
              accessibilityRole="button"
              accessibilityLabel="Export JSON backup"
            >
              <Text style={styles.secondaryText}>
                {this.state.exporting ? 'Exporting Backup...' : 'Export Backup JSON'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B0C0B',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: 40,
    gap: 16,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#393F39',
    backgroundColor: '#141614',
  },
  badgeText: {
    color: '#9FA49B',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 1,
  },
  title: {
    color: '#F3F1EA',
    fontFamily: fonts.displayBold,
    fontSize: 28,
    letterSpacing: -0.6,
  },
  sub: {
    color: '#9FA49B',
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 21,
  },
  errorBox: {
    backgroundColor: '#141614',
    borderWidth: 1,
    borderColor: '#262A26',
    borderRadius: radius.md,
    padding: 14,
  },
  errorText: {
    color: '#F3F1EA',
    fontFamily: fonts.monoMedium,
    fontSize: 12,
    lineHeight: 18,
  },
  statusText: {
    color: '#C8F135',
    fontFamily: fonts.monoMedium,
    fontSize: 12,
  },
  actions: {
    gap: 10,
    paddingTop: 6,
  },
  primaryBtn: {
    backgroundColor: '#F3F1EA',
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: {
    color: '#0B0C0B',
    fontFamily: fonts.displayBold,
    fontSize: 15,
  },
  secondaryBtn: {
    backgroundColor: '#141614',
    borderWidth: 1,
    borderColor: '#393F39',
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryText: {
    color: '#F3F1EA',
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
});
