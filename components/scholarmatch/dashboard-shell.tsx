"use client";
import Link from "next/link";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {usePathname,useRouter} from "next/navigation";
import {
  Bell,BellOff,BriefcaseBusiness,CheckCheck,CheckCircle2,ChevronRight,ClipboardCheck,Compass,Crown,Download,FileText,
  Globe,GraduationCap,LayoutDashboard,LogOut,Mail,RefreshCw,
  Settings2,Shield,ShieldCheck,User,Users,X,
} from "lucide-react";
import {nav,first} from "./ui";
import {VIEW_PATHS} from "./routes";
import {useScholarMatch} from "./provider";

function formatRelativeTime(iso:string){
  const diffMs=Date.now()-new Date(iso).getTime();
  if(!Number.isFinite(diffMs)||diffMs<60_000)return "Just now";
  const mins=Math.floor(diffMs/60_000);
  if(mins<60)return `${mins}m ago`;
  const hrs=Math.floor(mins/60);
  if(hrs<24)return `${hrs}h ago`;
  const days=Math.floor(hrs/24);
  if(days<7)return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function DashboardShell({children,userName,isAdmin}:{children:ReactNode;userName:string;isAdmin:boolean}){
  const {
    view,store,p,mobileMenu,setMobileMenu,notify,toast,setToast,workspaceSyncError,
    notifications,unreadCount,markNotificationRead,markAllNotificationsRead,syncMailReplies,syncingReplies,
    mailbox,
  }=useScholarMatch();
  const router=useRouter();
  const pathname=usePathname();
  const isAdminRoute=pathname.startsWith("/admin");
  const adminNav=[
    {href:"/admin",label:"Overview",icon:Shield},
    {href:"/admin/users",label:"Users",icon:Users},
    {href:"/admin/cvs",label:"CVs",icon:FileText},
    {href:"/admin/opportunities",label:"Opportunities",icon:BriefcaseBusiness},
    {href:"/admin/professors",label:"Professors",icon:GraduationCap},
    {href:"/admin/plans",label:"Plans",icon:Crown},
    {href:"/admin/website",label:"Website",icon:Globe},
    {href:"/admin/exports",label:"Exports",icon:Download},
  ];
  const [signingOut,setSigningOut]=useState(false);
  const [notifOpen,setNotifOpen]=useState(false);
  const [profileMenuOpen,setProfileMenuOpen]=useState(false);
  const [notifEnabled,setNotifEnabled]=useState(true);
  const notifRef=useRef<HTMLDivElement>(null);
  const profileMenuRef=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    try{
      const saved=localStorage.getItem("scholarmatch-notif-enabled-v1");
      if(saved==="false")setNotifEnabled(false);
    }catch{}
  },[]);

  function toggleNotifications(){
    setNotifEnabled(prev=>{
      const next=!prev;
      try{localStorage.setItem("scholarmatch-notif-enabled-v1",String(next));}catch{}
      notify(next?"Notifications enabled":"Notifications turned off");
      return next;
    });
  }

  useEffect(()=>{
    function onOutside(e:MouseEvent){
      if(notifRef.current&&!notifRef.current.contains(e.target as Node)){
        setNotifOpen(false);
      }
      if(profileMenuRef.current&&!profileMenuRef.current.contains(e.target as Node)){
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown",onOutside);
    return ()=>document.removeEventListener("mousedown",onOutside);
  },[]);

  useEffect(()=>{
    if(!mobileMenu||!window.matchMedia("(max-width: 780px)").matches)return;
    const body=document.body;
    const scrollY=window.scrollY;
    const previousPosition=body.style.position;
    const previousTop=body.style.top;
    const previousWidth=body.style.width;
    const previousOverflow=body.style.overflow;
    const previousPaddingRight=body.style.paddingRight;
    body.style.position="fixed";
    body.style.top=`-${scrollY}px`;
    body.style.width="100%";
    body.style.overflow="hidden";
    body.style.paddingRight=`${window.innerWidth-document.documentElement.clientWidth}px`;
    return ()=>{
      body.style.position=previousPosition;
      body.style.top=previousTop;
      body.style.width=previousWidth;
      body.style.overflow=previousOverflow;
      body.style.paddingRight=previousPaddingRight;
      window.requestAnimationFrame(()=>window.scrollTo(0,scrollY));
    };
  },[mobileMenu]);

  useEffect(()=>{setMobileMenu(false);setNotifOpen(false);setProfileMenuOpen(false);},[pathname,setMobileMenu]);

  async function signOut(){
    setSigningOut(true);
    try{
      const response=await fetch("/api/auth/signout",{method:"POST"});
      const raw=await response.text();
      let result:{error?:string}={};
      if(raw.trim()){try{result=JSON.parse(raw) as {error?:string};}catch{}}
      if(!response.ok)throw new Error(result.error||"Could not sign out.");
      router.replace("/sign-in");
      router.refresh();
    }catch(error){
      notify(error instanceof Error?error.message:"Could not sign out.");
      setSigningOut(false);
    }
  }

  const navigationItems=isAdmin
    ?adminNav.map(item=>{
      const Icon=item.icon;
      const selected=pathname===item.href||(item.href!=="/admin"&&pathname.startsWith(`${item.href}/`));
      return <Link key={item.href} href={item.href} className={`nav-item ${selected?"selected":""}`} aria-current={selected?"page":undefined} onClick={()=>setMobileMenu(false)}><Icon size={18}/><span>{item.label}</span></Link>;
    })
    :nav.map(item=>{
      const Icon=item.icon;
      const selected=view===item.id;
      return <Link key={item.id} href={VIEW_PATHS[item.id]} aria-current={selected?"page":undefined} className={`nav-item ${selected?"selected":""}`} onClick={()=>setMobileMenu(false)}><Icon size={18}/><span>{item.label}</span>{item.id==="tracker"&&store.tracked.length>0&&<span className="nav-count">{store.tracked.length}</span>}{item.id==="outreach"&&store.recipients.length>0&&<span className="nav-count">{store.recipients.length}</span>}</Link>;
    });

  return <div className={`app-shell ${isAdmin?"admin-shell":""}`}>
    <aside id="dashboard-sidebar" className={`sidebar ${mobileMenu?"sidebar-open":""}`}>
      <Link href="/" className="brand brand-link" title="Go to ScholarMatch home">
        <div className="brand-mark"><GraduationCap size={21} strokeWidth={2.2}/></div>
        <div><strong>Scholar<span>Match</span></strong><small>{isAdmin?"Administration":"Research workspace"}</small></div>
      </Link>
      <div className="workspace-label">{isAdmin?"ADMINISTRATION":"WORKSPACE"}</div>
      <nav className="nav-list" aria-label={isAdmin?"Admin navigation":"Main navigation"}>{navigationItems}</nav>
      <div className="sidebar-bottom">
        <div className="avatar-row">
          <div className="avatar">{first(p.name||userName)}</div>
          <div className="avatar-info">
            <strong>{p.name||userName}</strong>
            <small>{isAdmin?"Administrator":mailbox.connected?"Gmail connected":"Signed in"}</small>
          </div>
          {!isAdmin&&<>
            <Link href="/settings" aria-label="Open settings" title="Settings"><Settings2 size={16} color="#64748b"/></Link>
            <button className="sidebar-signout" onClick={()=>void signOut()} disabled={signingOut} aria-label="Sign out" title="Sign out"><LogOut size={16}/></button>
          </>}
        </div>
      </div>
    </aside>

    {isAdmin&&mobileMenu&&<button className="overlay" onClick={()=>setMobileMenu(false)} aria-label="Close navigation"/>}

    <div className="workspace">
      <header className="topbar">
        <div className="topbar-left">
          <Link href="/" className="topbar-mobile-brand" aria-label="ScholarMatch home">
            <span className="brand-mark topbar-brand-mark"><GraduationCap size={17} strokeWidth={2.3}/></span>
            <span className="topbar-brand-text">Scholar<span>Match</span></span>
          </Link>
          <div className="breadcrumb">
            {isAdmin?<>
              <strong>Admin Center</strong>
              {pathname!=="/admin"&&<><ChevronRight size={14}/><strong>{adminNav.find(item=>pathname===item.href)?.label||"Administration"}</strong></>}
            </>:<>
              <span className="breadcrumb-context">Workspace</span>
              <ChevronRight size={14}/>
              <strong>{nav.find(x=>x.id===view)?.label}</strong>
            </>}
          </div>
        </div>
        <div className="topbar-right">
          <button className="sign-out-button" onClick={()=>void signOut()} disabled={signingOut}>
            <LogOut size={14}/>{signingOut?"Signing out...":"Sign out"}
          </button>
          {!isAdmin&&(
            <Link
              href="/professors"
              className={`icon-button topbar-icon-btn ${view==="recommendations"?"is-active":""}`}
              aria-label="Scholars"
              title="Scholars"
              onClick={()=>setMobileMenu(false)}
            >
              <GraduationCap size={19}/>
            </Link>
          )}
          {!isAdmin&&(
            <div className="notif-wrap" ref={notifRef}>
              <button
                type="button"
                className={`icon-button notif-button ${notifEnabled?"":"is-muted"}`}
                aria-label={`Notifications${!notifEnabled?" (off)":unreadCount>0?` (${unreadCount} unread)`:""}`}
                aria-expanded={notifOpen}
                onClick={()=>setNotifOpen(v=>!v)}
              >
                {notifEnabled?<Bell size={18}/>:<BellOff size={18}/>}
                {notifEnabled&&unreadCount>0&&<span className="notif-badge">{unreadCount>9?"9+":unreadCount}</span>}
              </button>
              {notifOpen&&(
                <div className="notif-popover" role="dialog" aria-label="Notifications">
                  <div className="notif-head">
                    <strong>Notifications</strong>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={notifEnabled}
                      aria-label={notifEnabled?"Turn notifications off":"Turn notifications on"}
                      className={`notif-switch ${notifEnabled?"is-on":""}`}
                      onClick={toggleNotifications}
                    >
                      <span className="notif-switch-label">{notifEnabled?"On":"Off"}</span>
                      <span className="notif-switch-track" aria-hidden="true">
                        <span className="notif-switch-thumb"/>
                      </span>
                    </button>
                  </div>
                  {notifEnabled&&(
                    <div className="notif-subbar">
                      <button
                        type="button"
                        className="ms-mini-btn"
                        disabled={syncingReplies}
                        onClick={()=>void syncMailReplies()}
                        title="Check Gmail for professor replies"
                      >
                        <RefreshCw size={12} className={syncingReplies?"spin":""}/> {syncingReplies?"Checking...":"Sync replies"}
                      </button>
                      {unreadCount>0&&(
                        <button type="button" className="ms-mini-btn muted" onClick={()=>void markAllNotificationsRead()}>
                          <CheckCheck size={12}/> Read all ({unreadCount})
                        </button>
                      )}
                    </div>
                  )}
                  <div className="notif-list">
                    {!notifEnabled?(
                      <div className="notif-empty">
                        <BellOff size={20}/>
                        <p>Notifications are off</p>
                        <span>Toggle On above anytime to see reply alerts and unread badges.</span>
                      </div>
                    ):notifications.length===0?(
                      <div className="notif-empty">
                        <Mail size={20}/>
                        <p>No mail reply notifications yet.</p>
                        <span>Replies detected via Gmail sync or logged in Outreach appear here.</span>
                      </div>
                    ):(
                      notifications.map(item=>(
                        <button
                          key={item.id}
                          type="button"
                          className={`notif-item ${item.isRead?"":"unread"}`}
                          onClick={()=>{
                            void markNotificationRead(item.id);
                            setNotifOpen(false);
                            if(item.link)router.push(item.link);
                          }}
                        >
                          <div className="notif-item-top">
                            <strong>{item.title}</strong>
                            <small>{formatRelativeTime(item.createdAt)}</small>
                          </div>
                          <p>{item.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          {!isAdmin&&(
            <div className="profile-menu-wrap" ref={profileMenuRef}>
              <button
                type="button"
                className="top-avatar top-avatar-btn"
                aria-label="Account menu"
                aria-expanded={profileMenuOpen}
                onClick={()=>{setNotifOpen(false);setProfileMenuOpen(v=>!v);}}
              >
                {first(p.name||userName)}
              </button>
              {profileMenuOpen&&(
                <div className="profile-menu-popover" role="menu" aria-label="Account menu">
                  <div className="profile-menu-head">
                    <strong>{p.name||userName}</strong>
                    <small>{mailbox.connected?"Gmail connected":"Signed in"}</small>
                  </div>
                  <Link href="/profile" role="menuitem" className="profile-menu-item" onClick={()=>setProfileMenuOpen(false)}>
                    <User size={15}/> My Profile
                  </Link>
                  <Link href="/subscription" role="menuitem" className="profile-menu-item" onClick={()=>setProfileMenuOpen(false)}>
                    <Crown size={15}/> Plans
                  </Link>
                  <Link href="/settings" role="menuitem" className="profile-menu-item" onClick={()=>setProfileMenuOpen(false)}>
                    <Settings2 size={15}/> Settings
                  </Link>
                </div>
              )}
            </div>
          )}
          {!isAdmin&&(
            <button
              type="button"
              className="icon-button mobile-signout-btn"
              onClick={()=>void signOut()}
              disabled={signingOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={18}/>
            </button>
          )}
        </div>
      </header>

      <main className="main-content">
        {!isAdmin&&workspaceSyncError&&(
          <div className="workspace-sync-warning" role="status">
            <ShieldCheck size={16}/>
            <span>{workspaceSyncError} Your changes are still kept in this browser.</span>
          </div>
        )}
        {children}
      </main>

      <footer className="footer">
        <span>© 2026 ScholarMatch · Developed by Sumaiya Fatiha Mim</span>
        <span className="footer-links">
          <Link href="/privacy">Privacy</Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms">Terms</Link>
        </span>
      </footer>
    </div>

    {!isAdmin&&<nav className="mobile-bottom-nav" aria-label="Primary navigation">
      {[
        {id:"overview" as const,label:"Home",icon:LayoutDashboard,count:0},
        {id:"explore" as const,label:"Opportunities",icon:Compass,count:0},
        {id:"recommendations" as const,label:"Scholars",icon:GraduationCap,count:0},
        {id:"outreach" as const,label:"Outreach",icon:Mail,count:store.recipients.length},
        {id:"tracker" as const,label:"Tracker",icon:ClipboardCheck,count:store.tracked.length},
        {id:"subscription" as const,label:"Plans",icon:Crown,count:0},
      ].map(item=>{
        const Icon=item.icon;
        const selected=view===item.id;
        return (
          <Link key={item.id} href={VIEW_PATHS[item.id]} aria-current={selected?"page":undefined} className={selected?"active":""}>
            <span className="mobile-nav-icon-wrap">
              <Icon size={19}/>
              {item.count>0&&<span className="mobile-nav-badge">{item.count>99?"99+":item.count}</span>}
            </span>
            <span className="mobile-nav-label">{item.label}</span>
          </Link>
        );
      })}
    </nav>}

    {toast&&<div className="toast" role="status"><CheckCircle2 size={16}/><span>{toast}</span><button onClick={()=>setToast("")} aria-label="Dismiss"><X size={14}/></button></div>}
  </div>;
}
