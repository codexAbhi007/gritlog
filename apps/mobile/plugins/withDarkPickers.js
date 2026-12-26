const { withAndroidStyles } = require('@expo/config-plugins');

/**
 * Forces Android DatePicker & TimePicker dialogs to render in dark Material theme
 * matching gritlog's dark canvas instead of AppCompat.Light white dialogs.
 */
module.exports = function withDarkPickers(config) {
  return withAndroidStyles(config, (modConfig) => {
    const resources = modConfig.modResults.resources;
    if (!resources.style) resources.style = [];

    const appTheme = resources.style.find((s) => s.$.name === 'AppTheme');
    if (appTheme) {
      appTheme.$.parent = 'Theme.AppCompat.DayNight.NoActionBar';
      if (!appTheme.item) appTheme.item = [];
      const setItem = (name, value) => {
        const existing = appTheme.item.find((it) => it.$.name === name);
        if (existing) existing._ = value;
        else appTheme.item.push({ $: { name }, _: value });
      };
      setItem('android:datePickerDialogTheme', '@style/GritDarkDatePicker');
      setItem('android:timePickerDialogTheme', '@style/GritDarkTimePicker');
    }

    const upsertStyle = (name, parent, items) => {
      const existing = resources.style.find((s) => s.$.name === name);
      if (existing) return;
      resources.style.push({
        $: { name, parent },
        item: items.map(([k, v]) => ({ $: { name: k }, _: v })),
      });
    };

    upsertStyle(
      'GritDarkDatePicker',
      'Theme.AppCompat.Dialog.Alert',
      [
        ['android:colorBackground', '#131613'],
        ['android:textColorPrimary', '#F3F1EA'],
        ['android:textColorSecondary', '#A1A69C'],
        ['colorAccent', '#C8F135'],
      ],
    );

    upsertStyle(
      'GritDarkTimePicker',
      'Theme.AppCompat.Dialog.Alert',
      [
        ['android:colorBackground', '#131613'],
        ['android:textColorPrimary', '#F3F1EA'],
        ['android:textColorSecondary', '#A1A69C'],
        ['colorAccent', '#C8F135'],
      ],
    );

    return modConfig;
  });
};
