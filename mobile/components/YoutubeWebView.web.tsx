import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import type { WebViewMessageEvent } from 'react-native-webview/lib/WebViewTypes';
import type { YoutubeWebViewHandle, YoutubeWebViewProps } from './YoutubeWebView.types';

const BRIDGE_SCRIPT =
  '<script>window.ReactNativeWebView=window.ReactNativeWebView||{postMessage:function(data){window.parent.postMessage(data,"*");}};<\/script>';

const YoutubeWebView = forwardRef<YoutubeWebViewHandle, YoutubeWebViewProps>(function YoutubeWebView(
  { source, onMessage, onError },
  ref,
) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const html = useMemo(() => {
    const head = '<head>';
    return source.html.includes(head) ? source.html.replace(head, head + BRIDGE_SCRIPT) : BRIDGE_SCRIPT + source.html;
  }, [source.html]);

  useImperativeHandle(
    ref,
    () => ({
      injectJavaScript(script) {
        const target = frameRef.current?.contentWindow as (Window & { eval?: (code: string) => unknown }) | null;
        target?.eval?.(script);
      },
    }),
    [],
  );

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      if (typeof event.data !== 'string') return;
      onMessage({ nativeEvent: { data: event.data } } as unknown as WebViewMessageEvent);
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onMessage]);

  return (
    <iframe
      ref={frameRef}
      title="YouTube"
      srcDoc={html}
      sandbox="allow-scripts allow-same-origin allow-presentation"
      allow="autoplay; encrypted-media; picture-in-picture"
      style={{ display: 'block', width: '100%', height: '100%', border: 0, backgroundColor: '#000000' }}
      onError={onError}
    />
  );
});

export default YoutubeWebView;
