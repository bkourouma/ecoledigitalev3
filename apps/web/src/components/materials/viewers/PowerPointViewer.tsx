"use client";

import { tx } from "@/platform/i18n/tx";
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Download, 
  ExternalLink, 
  FileText,
  AlertCircle,
  Maximize2
} from 'lucide-react';

interface PowerPointViewerProps {
  url: string;
  title?: string;
  onDownload?: () => void;
}

export function PowerPointViewer({ url, title, onDownload }: PowerPointViewerProps) {
  const [viewerError, setViewerError] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Check if URL is localhost/local development
  const isLocalUrl = url.includes('localhost') || url.includes('127.0.0.1') || url.includes('192.168.') || url.includes('10.0.') || url.includes('172.');

  // Office Online viewer URL for PowerPoint files
  const getOfficeViewerUrl = (fileUrl: string) => {
    // Microsoft Office Online viewer
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fileUrl)}`;
  };

  // Google Docs viewer as fallback
  const getGoogleViewerUrl = (fileUrl: string) => {
    return `https://docs.google.com/gview?url=${encodeURIComponent(fileUrl)}&embedded=true`;
  };

  const handleIframeError = () => {
    setViewerError(true);
  };

  // Auto-set error state for local URLs since external viewers can't access them
  useEffect(() => {
    if (isLocalUrl) {
      setViewerError(true);
    }
  }, [isLocalUrl]);

  const openInNewTab = () => {
    window.open(url, '_blank');
  };

  const toggleFullscreen = () => {
    setIsFullscreen(prev => !prev);
  };

  const containerClass = isFullscreen 
    ? "fixed inset-0 z-50 bg-white"
    : "w-full";

  return (
    <Card className={containerClass}>
      <CardHeader className={isFullscreen ? "border-b" : ""}>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 truncate">
            <FileText className="h-5 w-5 text-orange-500" />
            {title || tx("screens.components.materials.viewers.powerPointViewer.powerpointPresentation")}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={openInNewTab}
              title={tx("screens.components.materials.viewers.powerPointViewer.openInNewTab")}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              {tx("screens.components.materials.viewers.powerPointViewer.open")}
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={toggleFullscreen}
              title={isFullscreen ? tx("screens.common.exitFullscreen") : tx("screens.common.enterFullscreen")}
            >
              <Maximize2 className="h-4 w-4" />
            </Button>

            {onDownload && (
              <Button variant="outline" size="sm" onClick={onDownload}>
                <Download className="h-4 w-4 mr-2" />
                {tx("screens.common.download")}
              </Button>
            )}

            {isFullscreen && (
              <Button
                variant="outline"
                size="sm"
                onClick={toggleFullscreen}
              >
                ✕
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className={isFullscreen ? "p-0 h-full" : "space-y-4"}>
        {viewerError ? (
          <div className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {isLocalUrl
                  ? tx("screens.components.materials.viewers.powerPointViewer.powerpointPresentationsCannotBeDisplayedIn")
                  : tx("screens.components.materials.viewers.powerPointViewer.unableToDisplayThePowerpointPresentation")
                }
              </AlertDescription>
            </Alert>

            <div className="text-center space-y-4 py-8">
              <div className="text-6xl mb-4">📊</div>
              <h3 className="text-lg font-medium">{tx("screens.components.materials.viewers.powerPointViewer.powerpointPresentation")}</h3>
              <p className="text-gray-600 max-w-md mx-auto">
                {isLocalUrl
                  ? tx("screens.components.materials.viewers.powerPointViewer.duringLocalDevelopmentDownloadTheFile")
                  : tx("screens.components.materials.viewers.powerPointViewer.toViewThisPresentationYouCan")
                }
              </p>
              
              <div className="flex justify-center gap-4">
                <Button onClick={openInNewTab} variant="outline">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  {tx("screens.components.materials.viewers.powerPointViewer.openInNewTab2")}
                </Button>
                {onDownload && (
                  <Button onClick={onDownload}>
                    <Download className="h-4 w-4 mr-2" />
                    {tx("screens.components.materials.viewers.powerPointViewer.downloadFile")}
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className={`relative ${isFullscreen ? "h-full" : "h-[600px]"} bg-gray-50 rounded-lg overflow-hidden`}>
            {/* Try Office Online viewer first */}
            <iframe
              src={getOfficeViewerUrl(url)}
              width="100%"
              height="100%"
              frameBorder="0"
              title={title || tx("screens.components.materials.viewers.powerPointViewer.powerpointPresentation")}
              onError={handleIframeError}
              className="border-0"
              sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            />
            
            {/* Fallback message */}
            <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-90 opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none">
              <div className="text-center space-y-2">
                <p className="text-sm text-gray-600">
                  {tx("screens.components.materials.viewers.powerPointViewer.ifThePresentationDoesnTLoad")}
                </p>
                <Button 
                  onClick={openInNewTab} 
                  size="sm" 
                  variant="outline"
                  className="pointer-events-auto"
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  {tx("screens.components.materials.viewers.powerPointViewer.openInNewTab2")}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Alternative viewers section */}
        {!isFullscreen && (
          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-2">{tx("screens.components.materials.viewers.powerPointViewer.alternativeViewers")}</h4>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(getOfficeViewerUrl(url), '_blank')}
              >
                {tx("screens.components.materials.viewers.powerPointViewer.microsoftOfficeOnline")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(getGoogleViewerUrl(url), '_blank')}
              >
                {tx("screens.components.materials.viewers.powerPointViewer.googleDocsViewer")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={openInNewTab}
              >
                {tx("screens.components.materials.viewers.powerPointViewer.directLink")}
              </Button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {tx("screens.components.materials.viewers.powerPointViewer.differentViewersMayHaveVaryingCompatibility")}
            </p>
          </div>
        )}

        {/* File info */}
        {!isFullscreen && (
          <div className="text-sm text-gray-500 text-center border-t pt-4">
            <p>
              {tx("screens.components.materials.viewers.powerPointViewer.powerpointPresentationsAreBestViewedIn")}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
