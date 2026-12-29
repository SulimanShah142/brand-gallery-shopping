import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { authClient } from '../lib/auth-client';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { API_URL } from '../lib/config';

export default function SettingsPage() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [name, setName] = useState(session?.user?.name || '');
  const [email, setEmail] = useState(session?.user?.email || '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setName(session?.user?.name || '');
    setEmail(session?.user?.email || '');
  }, [session?.user?.email, session?.user?.name]);

  const handleUpdate = async () => {
    setLoading(true);
    try {
      const token = session?.session?.token;
      if (!token) throw new Error('Please sign in again.');
      const response = await fetch(`${API_URL}/api/user/update-profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: name.trim() }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error || 'Failed to save profile.');
      Alert.alert('Saved', 'Your profile information was updated.');
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to save profile.');
    } finally {
      setLoading(false);
    }
  };

return (
  <ScrollView style={styles.container} contentContainerStyle={styles.content}>
    {/* SHEIN STYLE HEADER */}
    <View style={styles.header}>
      <TouchableOpacity onPress={() => router.back()} style={styles.headerIcon}>
        <Ionicons name="chevron-back" size={24} color="#000" />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>PERSONAL INFORMATION</Text>
      <TouchableOpacity onPress={handleUpdate} disabled={loading} style={styles.headerIcon}>
        {loading ? <ActivityIndicator size="small" color="#000" /> : <Text style={styles.saveBtn}>SAVE</Text>}
      </TouchableOpacity>
    </View>

    <View style={styles.pageIntro}>
      <Text style={styles.eyebrow}>ACCOUNT / PROFILE</Text>
      <Text style={styles.introTitle}>Your information</Text>
      <Text style={styles.introSubtitle}>Keep your contact details up to date for a smoother delivery.</Text>
    </View>

    {/* PROFILE IMAGE SECTION */}
    <View style={styles.avatarSection}>
      <View style={styles.avatarWrapper}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{name[0]?.toUpperCase()}</Text>
        </View>
        <TouchableOpacity style={styles.cameraIcon}>
          <Ionicons name="camera" size={16} color="#FFF" />
        </TouchableOpacity>
      </View>
      <Text style={styles.userName}>{name.toUpperCase()}</Text>
    </View>

    {/* MINIMALIST FORM */}
    <View style={styles.form}>
      <View style={styles.inputBox}>
        <Text style={styles.label}>FULL NAME</Text>
        <TextInput 
          style={styles.input} 
          value={name} 
          onChangeText={setName} 
          placeholder="Enter your name"
          placeholderTextColor="#BBB"
        />
      </View>

      <View style={styles.inputBox}>
        <Text style={styles.label}>EMAIL ADDRESS</Text>
        <TextInput 
          style={[styles.input, { color: '#AAA' }]} 
          value={email} 
          editable={false} 
        />
        <Ionicons name="lock-closed-outline" size={14} color="#CCC" style={styles.lockIcon} />
      </View>

    </View>

    {/* LOGOUT - Minimalist Footer Link */}
    <TouchableOpacity 
      style={styles.logoutWrapper} 
      onPress={() => authClient.signOut().then(() => router.replace('/sign-in'))}
    >
      <Text style={styles.logoutText}>SIGN OUT OF ACCOUNT</Text>
    </TouchableOpacity>
  </ScrollView>
);
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { paddingBottom: 40 },
  
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 18,
    paddingTop: 60, 
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#EAEAEA',
    backgroundColor: '#F7F7F8'
  },
  headerIcon: { width: 50, minHeight: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 10, fontWeight: '900', letterSpacing: 1.2, color: '#111111' },
  saveBtn: { fontSize: 10, fontWeight: '900', color: '#111111', textAlign: 'right', letterSpacing: 0.8 },
  
  pageIntro: { paddingHorizontal: 20, paddingTop: 14 },
  eyebrow: { color: '#999999', fontSize: 9, fontWeight: '900', letterSpacing: 1.6, marginBottom: 6 },
  introTitle: { color: '#111111', fontSize: 23, fontWeight: '900', letterSpacing: -0.4 },
  introSubtitle: { color: '#777777', fontSize: 12, lineHeight: 17, marginTop: 5 },
  avatarSection: { alignItems: 'center', marginTop: 22, marginBottom: 20 },
  avatarWrapper: { position: 'relative' },
  avatarCircle: { 
    width: 90, 
    height: 90, 
    borderRadius: 45, 
    backgroundColor: '#FFFFFF',
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EAEAEA'
  },
  avatarText: { fontSize: 32, fontWeight: '300', color: '#000' },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#000',
    padding: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFF'
  },
  userName: { marginTop: 12, fontSize: 12, fontWeight: '900', letterSpacing: 1 },

  form: { marginHorizontal: 18, padding: 18, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EAEAEA' },
  inputBox: { 
    marginBottom: 14,
    position: 'relative' 
  },
  label: { 
    fontSize: 9,
    fontWeight: '900',
    color: '#666666',
    letterSpacing: 1,
    marginBottom: 7,
    textTransform: 'uppercase'
  },
  input: { 
    minHeight: 49,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13,
    color: '#111111',
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#EAEAEA',
    borderRadius: 12,
    fontWeight: '600'
  },
  lockIcon: { position: 'absolute', right: 12, bottom: 17 },

  logoutWrapper: { 
    marginHorizontal: 18,
    marginTop: 16,
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8CDCD',
    backgroundColor: '#FFF9F9'
  },
  logoutText: { 
    fontSize: 9,
    fontWeight: '900',
    color: '#9A5555',
    letterSpacing: 1.2
  }
});
