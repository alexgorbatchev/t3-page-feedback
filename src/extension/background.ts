chrome.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) return;
  const { id: tabId } = tab;
  // Neither call may be awaited: Chrome only opens the panel directly from the click.
  void chrome.sidePanel.setOptions({ tabId, path: `panel.html?tab=${tabId}`, enabled: true });
  void chrome.sidePanel.open({ tabId });
});
