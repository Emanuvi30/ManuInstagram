import React, { useState, useEffect } from "react";
// Importações do Firebase
import { initializeApp } from "firebase/app";
import { 
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, signOut 
} from "firebase/auth";
import { 
  getFirestore, collection, addDoc, query, orderBy, 
  onSnapshot, serverTimestamp, doc, updateDoc, arrayUnion, where 
} from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";

// --- CONFIGURAÇÃO FIREBASE ---
const firebaseConfig = {
  apiKey: "SUA_API_KEY",
  authDomain: "SEU_AUTH_DOMAIN",
  projectId: "SEU_PROJECT_ID",
  storageBucket: "SEU_STORAGE_BUCKET",
  messagingSenderId: "SEU_MESSAGING_SENDER_ID",
  appId: "SEU_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// --- COMPONENTE DE POST ---
const Post = ({ post, user }) => {
  const [comment, setComment] = useState("");

  const handleLike = async () => {
    const postRef = doc(db, "posts", post.id);
    await updateDoc(postRef, { likes: arrayUnion(user.uid) });
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!comment) return;
    const postRef = doc(db, "posts", post.id);
    await updateDoc(postRef, {
      comments: arrayUnion({ text: comment, username: user.email.split('@')[0] })
    });
    setComment("");
  };

  return (
    <div className="bg-white border border-gray-300 rounded-md mb-8 max-w-md mx-auto w-full">
      <div className="p-4 font-bold flex items-center gap-2">
        <div className="w-8 h-8 bg-gradient-to-tr from-yellow-400 to-purple-600 rounded-full"></div>
        {post.username}
      </div>
      <img src={post.imageUrl} alt="Post" className="w-full aspect-square object-cover" />
      <div className="p-4">
        <button onClick={handleLike} className="text-2xl mb-2">
          {post.likes?.includes(user.uid) ? "❤️" : "🤍"} 
          <span className="text-sm ml-1">{post.likes?.length || 0}</span>
        </button>
        <p className="text-sm">
          <span className="font-bold mr-2">{post.username}</span>{post.caption}
        </p>
        <div className="mt-3 space-y-1">
          {post.comments?.map((c, i) => (
            <p key={i} className="text-xs"><span className="font-bold">{c.username}</span> {c.text}</p>
          ))}
        </div>
        <form onSubmit={handleAddComment} className="mt-4 flex border-t pt-3">
          <input 
            className="flex-1 text-sm outline-none" 
            placeholder="Adicione um comentário..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <button type="submit" className="text-blue-500 font-bold text-sm ml-2">Publicar</button>
        </form>
      </div>
    </div>
  );
};

// --- COMPONENTE PRINCIPAL (APP) ---
export default function ManuInstagram() {
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [caption, setCaption] = useState("");
  const [image, setImage] = useState(null);
  const [view, setView] = useState("feed"); // 'feed' ou 'profile'

  // Monitorar Autenticação
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => setUser(user));
    return unsub;
  }, []);

  // Monitorar Posts
  useEffect(() => {
    if (!user) return;
    let q = query(collection(db, "posts"), orderBy("timestamp", "desc"));
    
    if (view === "profile") {
      q = query(collection(db, "posts"), where("uid", "==", user.uid), orderBy("timestamp", "desc"));
    }

    const unsub = onSnapshot(q, (snap) => {
      setPosts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, [user, view]);

  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      if (isRegister) await createUserWithEmailAndPassword(auth, email, password);
      else await signInWithEmailAndPassword(auth, email, password);
    } catch (err) { alert(err.message); }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!image) return alert("Selecione uma imagem!");
    
    const fileRef = ref(storage, `posts/${Date.now()}-${image.name}`);
    await uploadBytes(fileRef, image);
    const url = await getDownloadURL(fileRef);

    await addDoc(collection(db, "posts"), {
      imageUrl: url,
      caption,
      username: user.email.split('@')[0],
      uid: user.uid,
      likes: [],
      comments: [],
      timestamp: serverTimestamp()
    });
    setCaption("");
    setImage(null);
  };

  // TELA DE LOGIN
  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white p-8 border border-gray-300 w-full max-w-sm text-center">
          <h1 className="text-4xl font-serif italic mb-8">ManuInstagram</h1>
          <form onSubmit={handleAuth} className="flex flex-col gap-2">
            <input className="border p-2 text-xs bg-gray-50 rounded" type="email" placeholder="E-mail" onChange={e => setEmail(e.target.value)} />
            <input className="border p-2 text-xs bg-gray-50 rounded" type="password" placeholder="Senha" onChange={e => setPassword(e.target.value)} />
            <button className="bg-blue-500 text-white py-1.5 rounded font-bold mt-2 hover:bg-blue-600">
              {isRegister ? "Cadastrar" : "Entrar"}
            </button>
          </form>
          <button onClick={() => setIsRegister(!isRegister)} className="text-blue-900 text-xs mt-6 font-semibold">
            {isRegister ? "Tem uma conta? Conecte-se" : "Não tem uma conta? Cadastre-se"}
          </button>
        </div>
      </div>
    );
  }

  // TELA PRINCIPAL (FEED + PERFIL)
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <nav className="fixed top-0 w-full bg-white border-b h-16 flex items-center justify-between px-4 md:px-40 z-50">
        <h1 className="text-2xl font-serif italic cursor-pointer" onClick={() => setView("feed")}>ManuInstagram</h1>
        <div className="flex gap-4 items-center">
          <button onClick={() => setView("feed")} className="text-xl">🏠</button>
          <button onClick={() => setView("profile")} className="text-xl">👤</button>
          <button onClick={() => signOut(auth)} className="text-sm font-bold text-red-500">Sair</button>
        </div>
      </nav>

      <main className="pt-24 pb-10 px-4">
        {/* Modal/Upload apenas no Feed */}
        {view === "feed" && (
          <div className="bg-white p-4 border rounded-md max-w-md mx-auto mb-8">
             <h2 className="font-bold mb-2">Nova Publicação</h2>
             <input type="file" className="text-xs mb-2" onChange={e => setImage(e.target.files[0])} />
             <textarea 
               className="w-full border p-2 text-sm rounded mb-2" 
               placeholder="Legenda..." 
               value={caption}
               onChange={e => setCaption(e.target.value)}
             />
             <button onClick={handleUpload} className="w-full bg-blue-500 text-white py-1 rounded font-bold text-sm">Postar</button>
          </div>
        )}

        {/* Header de Perfil */}
        {view === "profile" && (
          <div className="max-w-md mx-auto mb-8 border-b pb-8 flex items-center gap-8">
            <div className="w-20 h-20 bg-gray-300 rounded-full"></div>
            <div>
              <h2 className="text-xl font-light">{user.email.split('@')[0]}</h2>
              <p className="text-sm font-bold">{posts.length} publicações</p>
            </div>
          </div>
        )}

        {/* Listagem de Posts */}
        <div className="flex flex-col items-center">
          {posts.length > 0 ? (
            posts.map(post => <Post key={post.id} post={post} user={user} />)
          ) : (
            <p className="text-gray-400 mt-10">Nenhuma publicação encontrada.</p>
          )}
        </div>
      </main>
    </div>
  );
}