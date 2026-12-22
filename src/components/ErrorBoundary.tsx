import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    const raw = error?.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด';
    const isPermissionError =
      raw.includes('Missing or insufficient permissions') ||
      raw.includes('PERMISSION_DENIED') ||
      raw.includes('Quota exceeded');

    let friendly = raw;
    if (raw.includes('Quota exceeded')) {
      friendly =
        'การใช้งานฐานข้อมูลเกินโควตาประจำวันชั่วคราว โควตาจะรีเซ็ตใหม่ในวันถัดไป กรุณาลองใหม่อีกครั้งในภายหลัง';
    } else if (raw.includes('Missing or insufficient permissions')) {
      friendly =
        'บัญชีของท่านไม่มีสิทธิ์เข้าถึงหรือแก้ไขข้อมูลในส่วนนี้ กรุณาตรวจสอบว่าท่านได้เข้าร่วมห้องแข่งขันด้วยรหัสที่ถูกต้องแล้ว';
    }

    return {
      hasError: true,
      errorMessage: friendly,
      isPermissionError,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: '', isPermissionError: false });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-red-50 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-lg font-semibold text-slate-900">
                {this.state.isPermissionError
                  ? 'ไม่สามารถเข้าถึงข้อมูลได้ในขณะนี้'
                  : 'เกิดข้อผิดพลาดในการแสดงผล'}
              </h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {this.state.errorMessage}
              </p>
              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>โหลดหน้าจอใหม่</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
