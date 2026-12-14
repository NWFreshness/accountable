"""Sample data, with every date relative to the day it runs, and the `npm run seed` command."""

import sys
from datetime import datetime, time, timedelta
from itertools import pairwise
from pathlib import Path

from sqlalchemy import delete, insert, make_url
from sqlalchemy.engine import Engine

from . import rules, settings
from .db import activities, contacts, deals, make_engine, organizations

ORGANIZATIONS = [
    # name, industry, website, notes
    (
        "Northwind Clinics",
        "Healthcare",
        "northwindclinics.com",
        "Four clinics in the metro area. Ana runs operations.",
    ),
    (
        "Harbor Lane Bakery",
        "Food and drink",
        "harborlanebakery.com",
        "Three shops, opening a fourth in spring.",
    ),
    ("Ridgeway Logistics", "Logistics", "ridgewaylogistics.com", "Regional haulier, 120 trucks."),
    (
        "Copperleaf Studio",
        "Professional services",
        "copperleaf.studio",
        "Design studio. Pays on time.",
    ),
    ("Alder & Finch Law", "Professional services", "alderfinch.law", ""),
    (
        "Bluewater Marine",
        "Marine services",
        "bluewatermarine.com",
        "Boat servicing on the coast. Wants a second site.",
    ),
    ("Meridian Foods", "Food and drink", "meridianfoods.com", "Wholesale distributor."),
    ("Saltbox Hotels", "Hospitality", "saltboxhotels.com", "Two boutique hotels."),
    (
        "Kestrel Engineering",
        "Manufacturing",
        "kestreleng.com",
        "Precision parts. Slow to approve spend.",
    ),
    (
        "Pinecrest Schools",
        "Education",
        "pinecrestschools.org",
        "Five schools, budget set each June.",
    ),
    ("Orchard Health", "Healthcare", "orchardhealth.com", ""),
    ("Granite Peak Outfitters", "Retail", "granitepeak.com", "Outdoor gear, strong online sales."),
    ("Tidewater Credit Union", "Finance", "tidewatercu.org", "Eight branches."),
    ("Lumen Analytics", "Technology", "lumenanalytics.io", "Fast-growing data consultancy."),
    ("Fairhaven Dental Group", "Healthcare", "fairhavendental.com", "Six practices."),
    ("Silverline Freight", "Logistics", "silverlinefreight.com", ""),
]

CONTACTS = [
    # name, job title, organization (or None), status
    ("Ana Ruiz", "Operations director", "Northwind Clinics", "customer"),
    ("Ben Okoro", "IT manager", "Northwind Clinics", "customer"),
    ("Tom Becker", "Owner", "Harbor Lane Bakery", "customer"),
    ("Tessa Wright", "Store manager", "Harbor Lane Bakery", "lead"),
    ("Sam Oduya", "Head of fleet", "Ridgeway Logistics", "customer"),
    ("Clara Voss", "Finance manager", "Ridgeway Logistics", "qualified"),
    ("Omar Haddad", "Warehouse lead", "Ridgeway Logistics", "lead"),
    ("Mia Lund", "Studio director", "Copperleaf Studio", "customer"),
    ("Felix Grant", "Producer", "Copperleaf Studio", "lead"),
    ("Grace Alder", "Managing partner", "Alder & Finch Law", "customer"),
    ("Henry Finch", "Office manager", "Alder & Finch Law", "lead"),
    ("Owen Price", "Service manager", "Bluewater Marine", "customer"),
    ("Lena Kovac", "Procurement manager", "Bluewater Marine", "qualified"),
    ("Rosa Diaz", "Supply chain lead", "Meridian Foods", "customer"),
    ("Victor Hale", "Finance director", "Meridian Foods", "qualified"),
    ("Leo Hart", "General manager", "Saltbox Hotels", "customer"),
    ("Nina Brooks", "Events manager", "Saltbox Hotels", "qualified"),
    ("Jun Park", "Engineering lead", "Kestrel Engineering", "customer"),
    ("Erik Sato", "Purchasing manager", "Kestrel Engineering", "lead"),
    ("Helen Shaw", "Head of IT", "Pinecrest Schools", "customer"),
    ("Paul Reyes", "Business manager", "Pinecrest Schools", "qualified"),
    ("Mei Chen", "IT coordinator", "Pinecrest Schools", "lead"),
    ("Priya Nair", "Digital lead", "Orchard Health", "customer"),
    ("Martin Webb", "Practice manager", "Orchard Health", "qualified"),
    ("Marcus Lee", "E-commerce manager", "Granite Peak Outfitters", "customer"),
    ("Ava Lindqvist", "Marketing lead", "Granite Peak Outfitters", "lead"),
    ("Diego Alvarez", "Store operations", "Granite Peak Outfitters", "lead"),
    ("Ben Cole", "Branch operations manager", "Tidewater Credit Union", "customer"),
    ("Sofia Ricci", "Compliance officer", "Tidewater Credit Union", "lead"),
    ("Iris Moreau", "VP of data", "Lumen Analytics", "customer"),
    ("Dev Patel", "Data engineer", "Lumen Analytics", "qualified"),
    ("Isaac Bloom", "CTO", "Lumen Analytics", "qualified"),
    ("Dana Okafor", "Operations manager", "Fairhaven Dental Group", "customer"),
    ("Ruth Mensah", "Clinic lead", "Fairhaven Dental Group", "lead"),
    ("Raj Mehta", "Head of planning", "Silverline Freight", "customer"),
    ("Kate Morgan", "Dispatch supervisor", "Silverline Freight", "lead"),
    ("Yusuf Arslan", "Fleet manager", "Silverline Freight", "qualified"),
    ("Jonah Fields", "Independent consultant", None, "lead"),
    ("Chloe Durand", "Buyer", None, "lead"),
    ("Hannah Kim", "Office manager", None, "lead"),
]

DEALS = [
    # stage, name, organization, main contact, value, close date in days from today (None: no date)
    ("Won", "Phase 1 rollout", "Northwind Clinics", "Ana Ruiz", 64000, -5),
    ("Won", "Inventory audit", "Meridian Foods", "Rosa Diaz", 21500, -12),
    ("Won", "Booking engine", "Saltbox Hotels", "Leo Hart", 88000, -24),
    ("Won", "Retainer for next year", "Copperleaf Studio", "Mia Lund", 15000, -33),
    ("Won", "Patient intake kiosks", "Orchard Health", "Priya Nair", 52000, -45),
    ("Won", "Staff laptops", "Pinecrest Schools", "Helen Shaw", 41000, -58),
    ("Won", "Cold chain sensors", "Meridian Foods", "Rosa Diaz", 36500, -72),
    ("Won", "Online store refresh", "Granite Peak Outfitters", "Marcus Lee", 29000, -85),
    ("Won", "Branch Wi-Fi", "Tidewater Credit Union", "Ben Cole", 47000, -101),
    ("Won", "Route planning trial", "Silverline Freight", "Raj Mehta", 18000, -118),
    ("Won", "Dashboards pilot", "Lumen Analytics", "Iris Moreau", 33000, -134),
    ("Won", "Chairside tablets", "Fairhaven Dental Group", "Dana Okafor", 26500, -150),
    ("Won", "Warehouse barcode upgrade", "Ridgeway Logistics", "Sam Oduya", 58000, -171),
    ("Won", "Conference room screens", "Saltbox Hotels", "Leo Hart", 24000, -192),
    ("Won", "Case management setup", "Alder & Finch Law", "Grace Alder", 31000, -215),
    ("Won", "Annual maintenance", "Kestrel Engineering", "Jun Park", 19500, -240),
    ("Won", "Front desk system", "Northwind Clinics", "Ben Okoro", 44000, -268),
    ("Won", "POS terminals", "Harbor Lane Bakery", "Tom Becker", 12500, -300),
    ("Won", "Boat telemetry", "Bluewater Marine", "Owen Price", 38000, -330),
    ("Lost", "Lab equipment lease", "Kestrel Engineering", "Erik Sato", 61000, -15),
    ("Lost", "Billing audit", "Orchard Health", "Martin Webb", 18000, -29),
    ("Lost", "Telematics bid", "Ridgeway Logistics", "Clara Voss", 44000, -48),
    ("Lost", "Loyalty app", "Granite Peak Outfitters", "Ava Lindqvist", 27000, -90),
    ("Lost", "Payroll migration", "Tidewater Credit Union", "Sofia Ricci", 35000, -140),
    ("Lost", "Catering contract", "Saltbox Hotels", "Nina Brooks", 9500, -200),
    ("New", "POS rollout", "Harbor Lane Bakery", "Tessa Wright", 18000, 74),
    ("New", "Annual support", "Northwind Clinics", "Ana Ruiz", 42000, 97),
    ("New", "Fleet tracking pilot", "Ridgeway Logistics", "Omar Haddad", 26500, 59),
    ("New", "Brand site rebuild", "Copperleaf Studio", "Felix Grant", 12000, 53),
    ("New", "Document workflow", "Alder & Finch Law", "Henry Finch", 31000, None),
    ("Qualified", "Service contracts", "Bluewater Marine", "Lena Kovac", 54000, 45),
    ("Qualified", "Warehouse scanners", "Meridian Foods", "Victor Hale", 38500, 22),
    ("Qualified", "Guest Wi-Fi upgrade", "Saltbox Hotels", "Nina Brooks", 47000, 66),
    ("Qualified", "CAD licences", "Kestrel Engineering", "Jun Park", 22000, -7),
    ("Proposal", "Device leasing", "Pinecrest Schools", "Paul Reyes", 96000, 38),
    ("Proposal", "Patient portal", "Orchard Health", "Priya Nair", 71000, 11),
    ("Proposal", "E-commerce replatform", "Granite Peak Outfitters", "Marcus Lee", 58000, -10),
    ("Proposal", "Branch kiosks", "Tidewater Credit Union", "Ben Cole", 64500, 31),
    ("Negotiation", "Data warehouse", "Lumen Analytics", "Iris Moreau", 118000, 14),
    ("Negotiation", "Multi-site rollout", "Fairhaven Dental Group", "Dana Okafor", 83000, -4),
    ("Negotiation", "Route optimisation", "Silverline Freight", "Raj Mehta", 49000, 35),
    ("Negotiation", "Second site setup", "Bluewater Marine", "Owen Price", 72000, -2),
]

# Lost deals were lost from this stage.
LOST_FROM = {
    "Lab equipment lease": "Negotiation",
    "Billing audit": "Proposal",
    "Telematics bid": "Proposal",
}

# Logged activities: (deal or contact name, type, description, days ago, hour, follow-up in days from today, done)
ACTIVITIES = [
    (
        "Multi-site rollout",
        "call",
        "Dana sent contract redlines on liability and payment terms",
        9,
        10,
        -6,
        False,
    ),
    ("CAD licences", "email", "Jun asked for a quote for 12 seats instead of 10", 6, 14, -3, False),
    (
        "Marcus Lee",
        "call",
        "Marcus wants to split the replatform into two phases",
        4,
        11,
        -1,
        False,
    ),
    ("Data warehouse", "call", "Iris confirmed the board approved the budget", 1, 9, 1, False),
    ("Patient portal", "call", "Priya wants single sign-on in phase 1", 0, 8, 2, False),
    ("Branch kiosks", "email", "Sent kiosk spec sheet to Ben", 2, 15, 3, False),
    ("Device leasing", "note", "Pinecrest needs devices before the spring term", 3, 13, 5, False),
    ("Second site setup", "call", "Owen asked for a second site in Q2", 6, 10, 6, False),
    ("Service contracts", "email", "Sent Lena the service contract draft", 8, 16, 12, False),
    (
        "Route optimisation",
        "note",
        "Raj will share route data after the holidays",
        5,
        12,
        20,
        False,
    ),
    ("Phase 1 rollout", "email", "Sent the signed order form to Ana", 1, 17, None, False),
    ("Leo Hart", "note", "Leo prefers quarterly billing", 2, 11, None, False),
    (
        "Booking engine",
        "call",
        "Go-live call with Leo, all rooms bookable online",
        20,
        10,
        -14,
        True,
    ),
    ("Warehouse scanners", "call", "Victor wants a site visit before sign-off", 10, 14, -2, True),
    (
        "Guest Wi-Fi upgrade",
        "email",
        "Shared coverage survey results with Nina",
        12,
        9,
        None,
        False,
    ),
    (
        "Fleet tracking pilot",
        "call",
        "Intro call with Omar, 20 trucks for the pilot",
        14,
        15,
        None,
        False,
    ),
    ("Brand site rebuild", "email", "Felix sent the brief", 16, 10, None, False),
    (
        "Document workflow",
        "note",
        "Henry is collecting requirements from the partners",
        18,
        12,
        None,
        False,
    ),
    ("Annual support", "call", "Ana asked about support for the new clinics", 7, 16, None, False),
    (
        "POS rollout",
        "email",
        "Tessa wants the same terminals as the other shops",
        11,
        9,
        None,
        False,
    ),
    ("Lab equipment lease", "call", "Erik chose a cheaper supplier", 15, 11, None, False),
    ("Billing audit", "email", "Martin put the audit on hold for a year", 29, 10, None, False),
    ("Telematics bid", "call", "Clara said the board picked the incumbent", 48, 14, None, False),
    ("Jonah Fields", "call", "Jonah may refer two of his clients", 21, 13, None, False),
    ("Chloe Durand", "email", "Chloe asked for a price list", 26, 10, None, False),
    ("Hannah Kim", "note", "Met Hannah at the chamber of commerce breakfast", 35, 8, None, False),
    (
        "Isaac Bloom",
        "call",
        "Isaac wants to talk about a second project next year",
        9,
        15,
        None,
        False,
    ),
    (
        "Ruth Mensah",
        "email",
        "Ruth asked for references from other dental groups",
        13,
        11,
        None,
        False,
    ),
    ("Kate Morgan", "note", "Kate handles day-to-day dispatch questions", 40, 10, None, False),
    ("Yusuf Arslan", "call", "Yusuf is reviewing fleet costs for next year", 17, 14, None, False),
    ("Sofia Ricci", "email", "Sofia sent the vendor security questionnaire", 60, 9, None, False),
    ("Mei Chen", "note", "Mei will run the device rollout at each school", 22, 12, None, False),
    (
        "Diego Alvarez",
        "call",
        "Diego wants handheld scanners for stock counts",
        30,
        16,
        None,
        False,
    ),
    ("Victor Hale", "email", "Victor confirmed the budget owner for scanners", 19, 13, None, False),
]


def seed(engine: Engine) -> None:
    """Replace every record with the sample data. The people in `users` stay."""
    today = rules.today()
    at = lambda days_ago, hour: datetime.combine(today - timedelta(days=days_ago), time(hour, 0))
    in_days = lambda n: None if n is None else today + timedelta(days=n)

    with engine.begin() as conn:
        for table in (activities, deals, contacts, organizations):
            conn.execute(delete(table))

        org_ids = {}
        for name, industry, website, notes in ORGANIZATIONS:
            org_ids[name] = conn.execute(
                insert(organizations)
                .values(name=name, industry=industry, website=website, notes=notes or None)
                .returning(organizations.c.id)
            ).scalar_one()

        contact_ids = {}
        for i, (name, title, org, status) in enumerate(CONTACTS):
            domain = next((o[2] for o in ORGANIZATIONS if o[0] == org), "example.com")
            contact_ids[name] = conn.execute(
                insert(contacts)
                .values(
                    name=name,
                    job_title=title,
                    status=status,
                    organization_id=org_ids.get(org),
                    email=f"{name.split()[0].lower()}@{domain}",
                    phone=f"(555) {100 + i * 7:03d}-{1000 + i * 137 % 9000:04d}",
                )
                .returning(contacts.c.id)
            ).scalar_one()

        deal_ids = {}
        positions = {s: 0 for s in rules.STAGES}
        for stage, name, org, contact, value, close in DEALS:
            deal_ids[name] = conn.execute(
                insert(deals)
                .values(
                    name=name,
                    stage=stage,
                    value=value,
                    probability=80 if name == "Data warehouse" else rules.PROBABILITY[stage],
                    close_date=in_days(close),
                    position=positions[stage],
                    organization_id=org_ids[org],
                    contact_id=contact_ids[contact],
                )
                .returning(deals.c.id)
            ).scalar_one()
            positions[stage] += 1

            # Stage history: one entry per move, spaced out before the close date (or before today).
            if stage == "Won":
                path = rules.STAGES[:5]
            elif stage == "Lost":
                last = LOST_FROM.get(name, "Qualified")
                path = rules.STAGES[: rules.STAGES.index(last) + 1] + ["Lost"]
            else:
                path = rules.STAGES[: rules.STAGES.index(stage) + 1]
            if stage in rules.CLOSED_STAGES:
                assert close is not None  # every closed sample deal has a close date
                end = -close
            else:
                end = 3 + len(name) % 5
            for step, (old, new) in enumerate(pairwise(path)):
                days_ago = end + (len(path) - 2 - step) * 11
                conn.execute(
                    insert(activities).values(
                        type="stage_change",
                        description=f"Moved from {old} to {new}",
                        happened_at=at(days_ago, 9 + step),
                        done=False,
                        deal_id=deal_ids[name],
                    )
                )

        for record, kind, text, days_ago, hour, follow_up, done in ACTIVITIES:
            link = (
                {"deal_id": deal_ids[record]}
                if record in deal_ids
                else {"contact_id": contact_ids[record]}
            )
            conn.execute(
                insert(activities).values(
                    type=kind,
                    description=text,
                    happened_at=min(at(days_ago, hour), rules.now()),
                    follow_up_date=in_days(follow_up),
                    done=done,
                    **link,
                )
            )

        # A first call with every contact, so each one has a timeline.
        for i, (name, *_rest) in enumerate(CONTACTS):
            conn.execute(
                insert(activities).values(
                    type="call",
                    description=f"First call with {name.split()[0]}",
                    happened_at=at(70 + i * 7, 10),
                    done=False,
                    contact_id=contact_ids[name],
                )
            )


def main(argv: list[str]) -> int:
    database_url = settings.database_url()
    url = make_url(database_url)
    where = url.host if url.host else Path(url.database or "").name
    if "--yes" not in argv:
        answer = input(
            f"This deletes all data in {where} and restores the sample data. Continue? (y/N) "
        )
        if answer.strip().lower() != "y":
            print("Nothing changed.")
            return 0
    engine = make_engine(database_url, seed_if_new=False)
    seed(engine)
    engine.dispose()
    print("Sample data restored.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
