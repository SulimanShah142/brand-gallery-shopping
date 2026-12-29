module.exports = ({ config }) => {
  const buildProfile = process.env.EAS_BUILD_PROFILE;
  const allowCleartext = buildProfile
    ? buildProfile === 'development'
    : process.env.NODE_ENV === 'development';

  return {
    ...config,
    android: {
      ...config.android,
      usesCleartextTraffic: allowCleartext,
    },
  };
};
